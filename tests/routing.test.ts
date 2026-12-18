import { describe, expect, it, vi } from "vitest";
import { pathToRegexp } from "next/dist/compiled/path-to-regexp";
import type { OriginConfig } from "@/lib/games/frame-policy";
import { rankMap } from "@/lib/games/rank";
import { scorePostAllowed } from "@/lib/rankings/origin";
import { decideRoute, gamesHostRedirects, hubUrl, isBuildFile, isPageLoad, NOT_ON_GAMES_ORIGIN, type RouteInput } from "@/lib/routing";
import { gamesCsp, gamesFrameAncestors, securityHeaderRules } from "@/lib/security-headers";
import { isTakedownCheckedFile, TAKEDOWN_CHECKED_EXT } from "@/lib/takedowns/model";
import { config as proxyConfig } from "@/proxy";

const HUB = "https://stellargame.vercel.app";
const GAMES = "https://sgh-juegos.vercel.app";
const GAMES_HOST = "sgh-juegos.vercel.app";
const HUB_HOST = "stellargame.vercel.app";

function input(over: Partial<RouteInput> = {}): RouteInput {
  return {
    host: HUB_HOST,
    pathname: "/es",
    gamesHost: GAMES_HOST,
    devGames: false,
    known: new Set(["hextris", "_savecheck", "runa"]),
    isRemoved: () => false,
    ...over,
  };
}

const removed = (...ids: string[]) => (id: string) => ids.includes(id);

describe("el proxy en el origen de juegos", () => {
  it("sirve los builds y el SDK", async () => {
    for (const pathname of ["/games/hextris/index.html", "/sdk/hub-sdk.js"]) {
      expect(await decideRoute(input({ host: GAMES_HOST, pathname })), pathname).toEqual({ kind: "next" });
    }
  });

  it("una página va al hub; la API, los internos de Next y los archivos de la raíz no existen", async () => {
    for (const pathname of ["/", "/es", "/es/profile", "/es/games/hextris", "/legal/takedown"]) {
      expect(await decideRoute(input({ host: GAMES_HOST, pathname })), pathname).toEqual({ kind: "to-hub" });
    }
    for (const pathname of ["/api/rankings", "/api/takedowns", "/sw.js", "/_next/static/chunks/a.js", "/robots.txt", "/sitemap.xml", "/screens/x.png"]) {
      expect(await decideRoute(input({ host: GAMES_HOST, pathname })), pathname).toEqual({ kind: "not-found" });
    }
  });

  it("en el host del hub, las mismas rutas siguen de largo", async () => {
    expect(await decideRoute(input({ pathname: "/es/profile" }))).toEqual({ kind: "next" });
    expect(await decideRoute(input({ pathname: "/games/hextris/index.html" }))).toEqual({ kind: "next" });
  });

  it("sin origen de juegos no hay nada que redirigir", async () => {
    expect(await decideRoute(input({ gamesHost: null, host: GAMES_HOST, pathname: "/es" }))).toEqual({ kind: "next" });
  });

  it("la URL del hub se arma a mano: una ruta con // o \\ no cambia de host", () => {
    expect(hubUrl("/es/profile", "?a=1", HUB).href).toBe(`${HUB}/es/profile?a=1`);
    for (const evil of ["//evil.example/x", "/\\evil.example/x", "\\\\evil.example/x"]) {
      const url = hubUrl(evil, "", HUB);
      expect(url.host, evil).toBe(HUB_HOST);
      expect(url.pathname, evil).toBe("/evil.example/x");
    }
  });

  it("isPageLoad distingue páginas de API, internos y archivos", () => {
    expect(isPageLoad("/es/games/x")).toBe(true);
    for (const p of ["/api/x", "/_next/data/x", "/sw.js"]) expect(isPageLoad(p), p).toBe(false);
  });
});

describe("el proxy y las bajas", () => {
  it("la ficha y el launcher de un juego dado de baja responden la página del 410", async () => {
    const isRemoved = removed("hextris");
    expect(await decideRoute(input({ pathname: "/es/games/hextris", isRemoved }))).toEqual({ kind: "gone-page", lang: "es" });
    expect(await decideRoute(input({ pathname: "/en/play/hextris", isRemoved }))).toEqual({ kind: "gone-page", lang: "en" });
    expect(await decideRoute(input({ pathname: "/es/games/runa", isRemoved }))).toEqual({ kind: "next" });
  });

  it("la entrada y los binarios de un build dado de baja responden 410 en texto, en los dos orígenes", async () => {
    const isRemoved = removed("hextris");
    for (const host of [HUB_HOST, GAMES_HOST]) {
      for (const file of ["index.html", "game.wasm", "game.pck", "game.data"]) {
        expect(await decideRoute(input({ host, pathname: `/games/hextris/${file}`, isRemoved })), `${host} ${file}`).toEqual({ kind: "gone-file" });
      }
    }
    expect(await decideRoute(input({ pathname: "/games/runa/index.html", isRemoved }))).toEqual({ kind: "next" });
  });

  it("no lee la lista de bajas para una página que no es de un juego", async () => {
    const isRemoved = vi.fn(() => true);
    await decideRoute(input({ pathname: "/es/explorar", isRemoved }));
    await decideRoute(input({ pathname: "/es/creditos", isRemoved }));
    expect(isRemoved).not.toHaveBeenCalled();
  });

  it("un id fuera del catálogo da el 404 real, aunque esté mal codificado", async () => {
    expect(await decideRoute(input({ pathname: "/es/games/no-existe" }))).toEqual({ kind: "unknown-game", lang: "es" });
    expect(await decideRoute(input({ pathname: "/es/games/%E0%A4%A" }))).toEqual({ kind: "unknown-game", lang: "es" });
  });

  it("sin prefijo de idioma, el proxy elige el idioma", async () => {
    expect(await decideRoute(input({ pathname: "/explorar" }))).toEqual({ kind: "pick-locale" });
  });

  it("un archivo sin extensión dentro de un build (LICENSE, LICENCE) se sirve, no va al prefijo de idioma", async () => {
    for (const pathname of ["/games/evolve/LICENSE", "/games/rompecabezas/LICENCE", "/games/x/doc/COPYING", "/sdk/LICENSE"]) {
      expect(isBuildFile(pathname), pathname).toBe(true);
      expect(await decideRoute(input({ pathname })), pathname).toEqual({ kind: "next" });
      expect(await decideRoute(input({ pathname, host: GAMES_HOST })), pathname).toEqual({ kind: "next" });
    }
    // La carpeta de un build sigue llevando a la ficha del juego.
    for (const pathname of ["/games/hextris", "/games/hextris/"]) {
      expect(isBuildFile(pathname), pathname).toBe(false);
      expect(await decideRoute(input({ pathname })), pathname).toEqual({ kind: "pick-locale" });
    }
  });

  it("los builds de prueba (/games/_*) son 404 salvo con los juegos de prueba prendidos", async () => {
    const pathname = "/games/_savecheck/index.html";
    expect(await decideRoute(input({ pathname }))).toEqual({ kind: "not-found" });
    expect(await decideRoute(input({ pathname, host: GAMES_HOST }))).toEqual({ kind: "not-found" });
    expect(await decideRoute(input({ pathname, devGames: true }))).toEqual({ kind: "next" });
  });

  it("el matcher del proxy ve las páginas y, de los builds, sólo la entrada y los binarios grandes", () => {
    const [pages, builds] = proxyConfig.matcher.map((m) => pathToRegexp(m));
    for (const p of ["/", "/es", "/es/games/hextris", "/games/hextris/"]) expect(pages.test(p), p).toBe(true);
    for (const p of ["/api/rankings", "/_next/static/a.js", "/sw.js", "/games/hextris/index.html"]) expect(pages.test(p), p).toBe(false);
    for (const ext of TAKEDOWN_CHECKED_EXT) {
      expect(builds.test(`/games/hextris/a.${ext}`), ext).toBe(true);
      expect(isTakedownCheckedFile(`/games/hextris/a.${ext}`), ext).toBe(true);
    }
    for (const p of ["/games/hextris/a.png", "/games/hextris/a.js", "/games/hextris/a.ogg"]) {
      expect(builds.test(p), p).toBe(false);
      expect(isTakedownCheckedFile(p), p).toBe(false);
    }
  });
});

describe("redirecciones del origen de juegos (next.config)", () => {
  it("sin origen de juegos, o con el mismo host del hub, no hay reglas", () => {
    expect(gamesHostRedirects(null, HUB)).toEqual([]);
    expect(gamesHostRedirects(HUB, HUB)).toEqual([]);
  });

  it("todo lo que no es /games/ ni /sdk/ va al hub con 308, sólo en el host de juegos", () => {
    const [rule] = gamesHostRedirects(GAMES, HUB);
    expect(rule).toEqual({
      source: NOT_ON_GAMES_ORIGIN,
      has: [{ type: "host", value: "sgh-juegos\\.vercel\\.app" }],
      destination: `${HUB}/:path`,
      permanent: true,
    });
    const re = pathToRegexp(rule.source);
    for (const p of ["/api/rankings", "/api/takedowns", "/sw.js", "/_next/static/chunks/a.js", "/robots.txt", "/sitemap.xml", "/es/profile", "/"]) {
      expect(re.test(p), p).toBe(true);
    }
    for (const p of ["/games/hextris/index.html", "/games/x/a.wasm", "/sdk/hub-sdk.js"]) expect(re.test(p), p).toBe(false);
    expect(new RegExp(`^${rule.has[0].value}$`).test(GAMES_HOST)).toBe(true);
    expect(new RegExp(`^${rule.has[0].value}$`).test("sgh-juegosXvercel.app")).toBe(false);
  });
});

describe("puntajes: sólo desde el hub", () => {
  const config: OriginConfig = { hubOrigins: [HUB], gamesOrigins: [GAMES], gamesOrigin: GAMES };

  it("acepta el hub y los pedidos sin Origin (scripts del servidor)", () => {
    expect(scorePostAllowed({ origin: HUB, host: HUB_HOST, requestOrigin: HUB }, config)).toBe(true);
    expect(scorePostAllowed({ origin: null, host: HUB_HOST, requestOrigin: HUB }, config)).toBe(true);
    expect(scorePostAllowed({ origin: "http://127.0.0.1:4430", host: "127.0.0.1:4430", requestOrigin: "http://127.0.0.1:4430" }, config)).toBe(true);
    // En local, req.url puede decir localhost aunque el Host sea 127.0.0.1.
    expect(scorePostAllowed({ origin: "http://127.0.0.1:4430", host: "127.0.0.1:4430", requestOrigin: "http://localhost:4430" }, config)).toBe(true);
  });

  it("rechaza el origen de juegos aunque sea el mismo origen del pedido", () => {
    // En Vercel, req.url sigue al Host: en el alias, Origin y req.url son el origen de juegos.
    expect(scorePostAllowed({ origin: GAMES, host: GAMES_HOST, requestOrigin: GAMES }, config)).toBe(false);
    expect(scorePostAllowed({ origin: GAMES, host: HUB_HOST, requestOrigin: HUB }, config)).toBe(false);
    expect(scorePostAllowed({ origin: null, host: GAMES_HOST, requestOrigin: GAMES }, config)).toBe(false);
  });

  it("rechaza otros sitios y el origen opaco", () => {
    expect(scorePostAllowed({ origin: "https://otro.example", host: HUB_HOST, requestOrigin: HUB }, config)).toBe(false);
    expect(scorePostAllowed({ origin: "https://otro.example", host: null, requestOrigin: HUB }, config)).toBe(false);
    expect(scorePostAllowed({ origin: "null", host: HUB_HOST, requestOrigin: HUB }, config)).toBe(false);
  });
});

describe("frame-ancestors de los builds", () => {
  it("sin origen de juegos, 'self'", () => {
    expect(gamesFrameAncestors({ hubOrigins: [HUB], gamesOrigins: [] })).toEqual(["'self'"]);
  });

  it("con origen de juegos, los orígenes del hub", () => {
    const config: OriginConfig = { hubOrigins: [HUB, "https://mi-hub.example"], gamesOrigins: [GAMES], gamesOrigin: GAMES };
    expect(gamesFrameAncestors(config)).toEqual([HUB, "https://mi-hub.example"]);
    const rule = securityHeaderRules({}, config).find((r) => r.source === "/games/:path*")!;
    const csp = rule.headers.find((h) => h.key === "Content-Security-Policy-Report-Only")!.value;
    expect(csp).toContain(`frame-ancestors ${HUB} https://mi-hub.example`);
    expect(csp).toBe(gamesCsp([HUB, "https://mi-hub.example"]));
  });

  it("con un origen de juegos local, también el hub en localhost y 127.0.0.1", () => {
    const local = "http://juegos.localhost:4431";
    expect(gamesFrameAncestors({ hubOrigins: [HUB], gamesOrigins: [local], gamesOrigin: local })).toEqual([
      HUB,
      "http://localhost:*",
      "http://127.0.0.1:*",
    ]);
  });
});

describe("puestos de un podio", () => {
  it("salen de la lista completa: una baja no sube a los de abajo", () => {
    const podium = [{ id: "a" }, { id: "b" }, { id: "c" }];
    const ranks = rankMap(podium);
    const visible = podium.filter((g) => g.id !== "a");
    expect(visible.map((g) => ranks.get(g.id))).toEqual([2, 3]);
  });
});
