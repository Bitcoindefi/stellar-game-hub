import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { games } from "@/lib/games/catalog";
import { commitUrl, creditsProblems, hostedGames, isPinnedBuildScripts, shortCommit } from "@/lib/games/credits";
import { devGames } from "@/lib/games/dev-games";
import { framePolicy, frameProfile, frameSources, playEntry, type OriginConfig, buildOrigins } from "@/lib/games/frame-policy";
import type { GameManifest, OpenSourceInfo } from "@/lib/games/types";

const HUB = "https://stellargame.vercel.app";
const GAMES = "https://sgh-juegos.vercel.app";
const SHA = "0123456789abcdef0123456789abcdef01234567";
const HUB_SHA = "89abcdef0123456789abcdef0123456789abcdef";
const PUBLIC = path.resolve(import.meta.dirname, "../public");

/** Con el origen de juegos configurado (NEXT_PUBLIC_GAMES_ORIGIN). */
const WITH_ORIGIN: OriginConfig = { hubOrigins: [HUB], gamesOrigins: [GAMES], gamesOrigin: GAMES };
/** Como hoy en producción: sin origen de juegos. */
const WITHOUT: OriginConfig = { hubOrigins: [HUB], gamesOrigins: [] };

const MIT: OpenSourceInfo = {
  holder: "Gabriele Cirulli",
  upstreamUrl: "https://github.com/gabrielecirulli/2048",
  commit: SHA,
  codeLicense: "MIT",
  licenseTextUrl: "/games/2048/LICENSE.txt",
  assetsLicense: "MIT",
};

function game(over: Partial<GameManifest> = {}): GameManifest {
  return {
    id: "2048",
    title: "2048",
    tagline: "",
    description: "",
    genres: ["Puzzle"],
    entry: "/games/2048/index.html",
    controls: "",
    orientation: "any",
    author: { name: "Gabriele Cirulli" },
    license: "MIT",
    origin: "third-party",
    openSource: MIT,
    sdk: false,
    achievements: [],
    cover: { from: "#000", to: "#fff", glyph: "grid" },
    ...over,
  };
}

describe("origen de juegos separado", () => {
  it("con NEXT_PUBLIC_GAMES_ORIGIN, un build alojado se carga desde ese origen y puede guardar", () => {
    const g = game();
    expect(playEntry(g, WITH_ORIGIN)).toBe(`${GAMES}/games/2048/index.html`);
    const p = framePolicy(g, HUB, WITH_ORIGIN);
    expect(p.profile).toBe("hosted-origin");
    expect(p.sandbox.split(" ")).toContain("allow-same-origin");
    expect(p.messageOrigins).toEqual([GAMES]);
  });

  it("sin la variable se carga del hub, con origen opaco, como hoy", () => {
    const g = game();
    expect(playEntry(g, WITHOUT)).toBe("/games/2048/index.html");
    const p = framePolicy(g, HUB, WITHOUT);
    expect(p.profile).toBe("hosted-opaque");
    expect(p.sandbox.split(" ")).not.toContain("allow-same-origin");
    expect(p.messageOrigins).toEqual(["null"]);
  });

  it("antes de saber el origen del hub (render del servidor), opaco", () => {
    expect(frameProfile(game(), null, WITH_ORIGIN)).toBe("hosted-opaque");
  });

  it("los juegos de otros sitios no cambian", () => {
    const external = game({ entry: "https://juego.example.com/", openSource: undefined, origin: "third-party" });
    expect(playEntry(external, WITH_ORIGIN)).toBe("https://juego.example.com/");
    expect(frameProfile(external, HUB, WITH_ORIGIN)).toBe("external");
  });

  it("un origen de juegos mal puesto en el propio hub nunca da allow-same-origin", () => {
    const wrong: OriginConfig = { hubOrigins: [HUB], gamesOrigins: [HUB], gamesOrigin: HUB };
    expect(frameProfile(game(), HUB, wrong)).toBe("hosted-opaque");
  });

  it("en local, el origen de juegos tiene que ser otro nombre que localhost", () => {
    const local = "http://juegos.localhost:4431";
    const config: OriginConfig = { hubOrigins: [], gamesOrigins: [local], gamesOrigin: local };
    expect(frameProfile(game(), "http://127.0.0.1:4430", config)).toBe("hosted-origin");
    const sameHost: OriginConfig = { hubOrigins: [], gamesOrigins: ["http://127.0.0.1:4431"], gamesOrigin: "http://127.0.0.1:4431" };
    expect(frameProfile(game(), "http://127.0.0.1:4430", sameHost)).toBe("hosted-opaque");
  });

  it("todo lo que viene del origen de juegos es un build alojado, aunque le falte openSource", () => {
    const g = game({ entry: `${GAMES}/games/x/index.html`, openSource: undefined });
    expect(frameProfile(g, HUB, WITH_ORIGIN)).toBe("hosted-origin");
    expect(framePolicy(g, HUB, WITH_ORIGIN).sandbox).not.toContain("allow-popups");
  });

  it("el origen de juegos entra al frame-src de la CSP sólo si hay builds alojados", () => {
    expect(frameSources([game()], WITH_ORIGIN)).toEqual([GAMES]);
    expect(frameSources([game()], WITHOUT)).toEqual([]);
  });
});

describe("créditos de los builds alojados", () => {
  it("un build completo no tiene nada pendiente", () => {
    expect(creditsProblems(game())).toEqual([]);
  });

  it("un juego de otro sitio no necesita créditos de build", () => {
    expect(creditsProblems(game({ entry: "https://juego.example.com/", openSource: undefined }))).toEqual([]);
  });

  it("marca cada dato que falta", () => {
    expect(creditsProblems(game({ openSource: undefined }))).toEqual(["openSource"]);
    const empty = { ...MIT, holder: " ", licenseTextUrl: "LICENSE", upstreamUrl: "http://x.com", commit: "abc123", assetsLicense: "" };
    expect(creditsProblems(game({ openSource: empty }))).toEqual(["holder", "licenseTextUrl", "upstreamUrl", "commit", "assetsLicense"]);
  });

  it("el commit exacto es obligatorio salvo en los juegos propios", () => {
    const noCommit = { ...MIT, commit: undefined };
    expect(creditsProblems(game({ openSource: noCommit }))).toEqual(["commit"]);
    expect(creditsProblems(game({ openSource: noCommit, origin: "original" }))).toEqual([]);
  });

  it("GPL y MPL piden el código exacto y los scripts del build", () => {
    const gpl = { ...MIT, codeLicense: "GPL-3.0-or-later" };
    expect(creditsProblems(game({ openSource: gpl }))).toEqual(["sourceUrl", "buildScriptsUrl"]);
    const complete = {
      ...gpl,
      sourceUrl: `https://github.com/x/y/tree/${SHA}`,
      buildScriptsUrl: `https://github.com/Bitcoindefi/stellar-game-hub/tree/${HUB_SHA}/ports/y`,
    };
    expect(creditsProblems(game({ openSource: complete, origin: "port" }))).toEqual([]);
    expect(creditsProblems(game({ openSource: { ...MIT, codeLicense: "MPL-2.0" } }))).toEqual(["sourceUrl", "buildScriptsUrl"]);
  });

  it("el código exacto nombra el commit, y los scripts quedan fijos en un commit del hub o junto al build", () => {
    const gpl = { ...MIT, codeLicense: "GPL-3.0-or-later", buildScriptsUrl: `https://github.com/Bitcoindefi/stellar-game-hub/tree/${HUB_SHA}/ports/2048` };
    expect(creditsProblems(game({ openSource: { ...gpl, sourceUrl: "https://github.com/x/y/tree/main" } }))).toEqual(["sourceUrl"]);
    expect(creditsProblems(game({ openSource: { ...gpl, sourceUrl: `https://github.com/x/y/archive/${SHA}.tar.gz` } }))).toEqual([]);
    expect(isPinnedBuildScripts("https://github.com/Bitcoindefi/stellar-game-hub/tree/main/ports/2048", "2048")).toBe(false);
    expect(isPinnedBuildScripts("https://github.com/otro/stellar-game-hub/tree/" + HUB_SHA + "/ports/2048", "2048")).toBe(false);
    expect(isPinnedBuildScripts(`https://github.com/Bitcoindefi/stellar-game-hub/blob/${HUB_SHA}/ports/2048/build.sh`, "2048")).toBe(true);
    expect(isPinnedBuildScripts("/games/2048/BUILD.txt", "2048")).toBe(true);
    expect(isPinnedBuildScripts("/games/otro/BUILD.txt", "2048")).toBe(false);
    expect(isPinnedBuildScripts("/games/2048/../x/BUILD.txt", "2048")).toBe(false);
    expect(isPinnedBuildScripts(undefined, "2048")).toBe(false);
  });

  it("una entrada absoluta en el origen de juegos cuenta como build alojado y pide créditos", () => {
    const absolute = game({ entry: `${GAMES}/games/x/index.html`, openSource: undefined });
    expect(creditsProblems(absolute, WITH_ORIGIN)).toEqual(["openSource"]);
    expect(hostedGames([absolute], WITH_ORIGIN)).toEqual([absolute]);
    expect(creditsProblems(absolute, WITHOUT)).toEqual([]);
  });

  it("enlaza el commit en GitHub, GitLab y Codeberg; en otro lado, sólo el hash", () => {
    expect(commitUrl("https://github.com/hextris/hextris", SHA)).toBe(`https://github.com/hextris/hextris/commit/${SHA}`);
    expect(commitUrl("https://github.com/a/b.git", SHA)).toBe(`https://github.com/a/b/commit/${SHA}`);
    expect(commitUrl("https://gitlab.com/a/b", SHA)).toBe(`https://gitlab.com/a/b/-/commit/${SHA}`);
    expect(commitUrl("https://codeberg.org/a/b", SHA)).toBe(`https://codeberg.org/a/b/commit/${SHA}`);
    expect(commitUrl("https://example.com/a/b", SHA)).toBeNull();
    expect(commitUrl("https://github.com/a", SHA)).toBeNull();
    expect(commitUrl("https://github.com/a/b", "abc")).toBeNull();
    expect(shortCommit(SHA)).toBe("0123456");
  });

  it("todo build alojado del catálogo tiene sus créditos completos", () => {
    for (const g of hostedGames(games)) expect(creditsProblems(g), g.id).toEqual([]);
  });

  it("la entrada de cada build alojado y su licencia local existen en public/", () => {
    const local = (url: string | undefined) => (url && url.startsWith("/") ? path.join(PUBLIC, url.split(/[?#]/)[0]) : null);
    for (const g of hostedGames(games)) {
      const entry = local(g.entry);
      if (entry) expect(existsSync(entry), `${g.id}: ${g.entry}`).toBe(true);
      const license = local(g.openSource?.licenseTextUrl);
      if (license) expect(existsSync(license), `${g.id}: ${g.openSource?.licenseTextUrl}`).toBe(true);
      const scripts = local(g.openSource?.buildScriptsUrl);
      if (scripts) expect(existsSync(scripts), `${g.id}: ${g.openSource?.buildScriptsUrl}`).toBe(true);
    }
    // La página de prueba de guardado (sólo con NEXT_PUBLIC_SGH_DEV_GAMES=1).
    expect(existsSync(path.join(PUBLIC, "games/_savecheck/index.html"))).toBe(true);
  });

  it("ningún juego del catálogo apunta con URL absoluta al origen de juegos: se usa /games/<id>/", () => {
    // playEntry arma la URL del origen de juegos; una entrada absoluta se saltaría la variable.
    for (const g of games) expect(/^https?:\/\/[^/]+\/games\//.test(g.entry), g.id).toBe(false);
  });

  it("los juegos de prueba no están en el catálogo de producción", () => {
    expect(devGames).toEqual([]);
    expect(games.some((g) => g.id.startsWith("_"))).toBe(false);
  });
});

describe("buildOrigins: el origen de juegos nunca es del hub", () => {
  // En Vercel, NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL es el dominio de producción
  // más corto del proyecto: con el alias sgh-juegos.vercel.app pasó a ser ese alias.
  const config = buildOrigins({
    site: "https://stellargame.vercel.app",
    vercelUrl: "stellargame-abc123-leocagli.vercel.app",
    vercelProductionUrl: "sgh-juegos.vercel.app",
    gamesOrigin: "https://sgh-juegos.vercel.app",
  });

  it("saca el origen de juegos de la lista del hub", () => {
    expect(config.gamesOrigins).toEqual(["https://sgh-juegos.vercel.app"]);
    expect(config.hubOrigins).toContain("https://stellargame.vercel.app");
    expect(config.hubOrigins).not.toContain("https://sgh-juegos.vercel.app");
  });

  it("un build alojado servido desde el origen de juegos lleva allow-same-origin", () => {
    const game = { id: "x", entry: "/games/2048/index.html" } as unknown as Parameters<typeof frameProfile>[0];
    expect(frameProfile(game, "https://stellargame.vercel.app", config)).toBe("hosted-origin");
  });
});
