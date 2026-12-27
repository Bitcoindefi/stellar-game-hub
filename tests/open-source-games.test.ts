import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { pathToRegexp } from "next/dist/compiled/path-to-regexp";
import { describe, expect, it } from "vitest";
import { games } from "@/lib/games/catalog";
import { hostedSaves, type OriginConfig } from "@/lib/games/frame-policy";
import { EN, GENRES, localize } from "@/lib/games/i18n";
import { requiresSourceOffer, section } from "@/lib/games/labels";
import { openSourceGames } from "@/lib/games/open-source";
import type { GameManifest } from "@/lib/games/types";
import { decideRoute } from "@/lib/routing";
import { config as proxyConfig } from "@/proxy";

const PUBLIC = path.resolve(import.meta.dirname, "..", "public");
const local = (url: string) => path.join(PUBLIC, url);

/** Todos los .html y .js que se sirven de un build (hub-changes.patch no se carga). */
function servedCode(id: string): string[] {
  const root = local(`/games/${id}`);
  return (readdirSync(root, { recursive: true, encoding: "utf8" }) as string[])
    .filter((f) => /\.(html?|js|mjs)$/.test(f))
    .map((f) => path.join(root, f));
}

const NO_ORIGIN: OriginConfig = { hubOrigins: ["https://hub.example"], gamesOrigins: [], gamesOrigin: null };
const WITH_ORIGIN: OriginConfig = {
  hubOrigins: ["https://hub.example"],
  gamesOrigins: ["https://juegos.example"],
  gamesOrigin: "https://juegos.example",
};

describe("si un build alojado guarda partidas", () => {
  const hosted = { entry: "/games/2048/index.html" } as GameManifest;

  it("guarda sólo si se carga desde el origen de juegos", () => {
    expect(hostedSaves(hosted, WITH_ORIGIN)).toBe(true);
    expect(hostedSaves(hosted, NO_ORIGIN)).toBe(false);
  });

  it("un origen de juegos que no está en la lista no cuenta", () => {
    expect(hostedSaves(hosted, { ...WITH_ORIGIN, gamesOrigins: [] })).toBe(false);
  });

  it("de un juego de otro sitio no dice nada", () => {
    expect(hostedSaves({ entry: "https://juego.example.com/" } as GameManifest, WITH_ORIGIN)).toBeNull();
  });
});

describe("juegos open source alojados", () => {
  it("están en el catálogo, en la sección Juegos y sin cadena", () => {
    expect(openSourceGames.length).toBeGreaterThanOrEqual(8);
    for (const g of openSourceGames) {
      expect(games, g.id).toContain(g);
      expect(section(g), g.id).toBe("juegos");
      expect(g.chain, g.id).toBeUndefined();
      expect(g.origin, g.id).toBe("third-party");
      expect(g.realMoney, g.id).toBeUndefined();
    }
  });

  it("dicen si se juegan con el dedo y tienen sus textos en inglés", () => {
    for (const g of openSourceGames) {
      expect(["yes", "partial", "no"], g.id).toContain(g.touch);
      expect(EN[g.id]?.controls, g.id).toBeTruthy();
    }
  });

  it("cada build trae su entrada, su licencia, UPSTREAM.txt con el commit y el storage de repuesto", () => {
    for (const g of openSourceGames) {
      const info = g.openSource!;
      expect(existsSync(local(g.entry)), g.entry).toBe(true);
      expect(existsSync(local(info.licenseTextUrl)), info.licenseTextUrl).toBe(true);
      const upstream = readFileSync(local(`/games/${g.id}/UPSTREAM.txt`), "utf8");
      expect(upstream, g.id).toContain(info.commit!);
      expect(upstream, g.id).toContain(info.upstreamUrl);
      // El shim va antes que cualquier script del juego.
      const html = readFileSync(local(g.entry), "utf8");
      const shim = html.indexOf('<script src="/sdk/hosted-shim.js"></script>');
      expect(shim, g.id).toBeGreaterThan(-1);
      expect(html.indexOf("<script"), g.id).toBe(shim);
    }
  });

  it("los copyleft enlazan el código exacto en su commit", () => {
    const copyleft = openSourceGames.filter((g) => requiresSourceOffer(g.openSource!.codeLicense));
    expect(copyleft.map((g) => g.id).sort()).toEqual(["a-dark-room", "evolve", "neverball", "panal"]);
    for (const g of copyleft) {
      const info = g.openSource!;
      expect(info.sourceUrl, g.id).toBe(`${info.upstreamUrl}/tree/${info.commit}`);
    }
  });

  it("ningún build carga analytics ni anuncios, ni enlaza tiendas de apps o diálogos para compartir en redes", () => {
    const banned =
      /googletagmanager|google-analytics\.com\/(analytics|ga)\.js|adsbygoogle|googlesyndication|itunes\.apple\.com|apps\.apple\.com|play\.google\.com\/store|facebook\.com\/sharer|twitter\.com\/intent|plus\.google\.com\/share|reddit\.com\/submit/i;
    for (const g of openSourceGames) {
      for (const file of servedCode(g.id)) {
        const text = readFileSync(file, "utf8");
        const hit = banned.exec(text);
        expect(hit?.[0], path.relative(PUBLIC, file)).toBeUndefined();
      }
    }
  });

  it("ningún build carga scripts ni hojas de estilo de otro sitio (todo va copiado al build)", () => {
    const remote = /<(script|link)\b[^>]*\b(src|href)\s*=\s*["']?(https?:)?\/\/[^"'\s>]+[^>]*>/gi;
    for (const g of openSourceGames) {
      for (const file of servedCode(g.id).filter((f) => f.endsWith(".html"))) {
        const html = readFileSync(file, "utf8");
        for (const m of html.matchAll(remote)) {
          const tag = m[0];
          // Un <link> que no carga nada (canonical, icon de otra página) no cuenta; un stylesheet o preload sí.
          if (m[1].toLowerCase() === "link" && !/rel\s*=\s*["']?(stylesheet|preload|modulepreload)/i.test(tag)) continue;
          expect(tag, path.relative(PUBLIC, file)).toBeUndefined();
        }
      }
    }
  });

  it("cada librería copiada de un CDN está en el build y la página la pide de ahí", () => {
    const vendored: Record<string, string[]> = {
      "particle-clicker": [
        "vendor/jquery-2.1.1.min.js",
        "vendor/angular-1.3.0-beta.17.min.js",
        "vendor/bootstrap-3.3.1.min.js",
        "vendor/font-awesome-4.2.0/css/font-awesome.min.css",
      ],
      evolve: [
        "lib/vendor/jquery-3.6.3.min.js",
        "lib/vendor/vue-2.7.14.min.js",
        "lib/vendor/buefy-0.9.22.min.js",
        "lib/vendor/popper-2.9.2.min.js",
        "lib/vendor/sortable-1.10.2.min.js",
        "lib/vendor/chart-3.8.2.min.js",
      ],
    };
    for (const [id, files] of Object.entries(vendored)) {
      const html = readFileSync(local(`/games/${id}/index.html`), "utf8");
      for (const f of files) {
        expect(existsSync(local(`/games/${id}/${f}`)), `${id}/${f}`).toBe(true);
        expect(html, `${id}/${f}`).toContain(`"${f}"`);
        // Con su licencia: MIT en el encabezado del archivo.
        expect(readFileSync(local(`/games/${id}/${f}`), "utf8").slice(0, 400), `${id}/${f}`).toMatch(/MIT|license/i);
      }
    }
  });

  it("las fuentes viajan con su licencia (Clear Sans: Apache-2.0; Exo 2 y Font Awesome: SIL OFL 1.1)", () => {
    expect(readFileSync(local("/games/2048/style/fonts/LICENSE-Apache-2.0.txt"), "utf8")).toContain("Apache License");
    for (const f of ["/games/panal/style/fonts/OFL.txt", "/games/panal/style/fa/fonts/OFL.txt", "/games/particle-clicker/vendor/font-awesome-4.2.0/fonts/OFL.txt"]) {
      expect(readFileSync(local(f), "utf8"), f).toContain("SIL OPEN FONT LICENSE Version 1.1");
    }
    expect(readFileSync(local("/games/panal/style/fonts/OFL.txt"), "utf8")).toContain("Natanael Gama");
  });

  it("los nombres que la investigación pidió cambiar no aparecen", () => {
    const shown = (g: GameManifest) => [g.title, g.tagline, EN[g.id]?.tagline ?? "", EN[g.id]?.title ?? ""].join(" ");
    for (const g of openSourceGames) expect(shown(g), g.id).not.toMatch(/tetris|connect[ _-]?four|cern/i);
    expect(readFileSync(local("/games/panal/index.html"), "utf8")).not.toMatch(/tetris|<title>Hextris/i);
    expect(readFileSync(local("/games/cuatro-en-linea/index.html"), "utf8")).not.toMatch(/connect[ _-]?four|offline or online/i);
    expect(readFileSync(local("/games/particle-clicker/index.html"), "utf8")).not.toMatch(/cern|facebook\.com|twitter\.com/i);
    expect(games.map((g) => g.id)).not.toContain("tower-game");
  });

  it("Neverball trae sus niveles: los paquetes de la lista existen, el lanzador instala Easy, Medium y Hard, y no se piden a otro sitio", () => {
    const dir = local("/games/neverball");
    const list = readFileSync(path.join(dir, "packages/available-packages.txt"), "utf8");
    const packages = list
      .split(/^(?=package )/m)
      .filter(Boolean)
      .map((block) => {
        const field = (key: string) => new RegExp(`^${key} (.*)$`, "m").exec(block)?.[1] ?? "";
        return {
          id: field("package"),
          filename: field("filename"),
          size: Number(field("size")),
          shot: field("shot"),
          levels: field("files").split(" ").filter((f) => f.endsWith(".sol")),
        };
      });
    const levels = Object.fromEntries(packages.map((p) => [p.id, p.levels.length]));
    expect(levels).toEqual({
      "course-putt": 18,
      "set-easy": 25,
      "set-fwp": 20,
      "set-hard": 25,
      "set-medium": 25,
      "set-mym": 25,
      "set-mym2": 25,
      "set-tones": 20,
    });
    for (const p of packages) {
      const zip = readFileSync(path.join(dir, "packages", p.filename));
      expect(zip.length, p.id).toBe(p.size);
      expect(existsSync(path.join(dir, "packages", p.shot)), p.shot).toBe(true);
      for (const level of p.levels) expect(zip.includes(level), `${p.id}: ${level}`).toBe(true);
    }

    const html = readFileSync(path.join(dir, "index.html"), "utf8");
    for (const id of ["set-easy", "set-medium", "set-hard", "course-putt"]) {
      expect(html, id).toContain(`Neverball.installPackage('${id}', Neverball.showProgress)`);
    }
    const wasm = readFileSync(path.join(dir, "neverball.wasm"));
    expect(wasm.includes("https://play.neverball.org/packages/")).toBe(false);
    expect(wasm.includes("\0packages/\0")).toBe(true);

    // Lo que promete la ficha.
    const game = openSourceGames.find((g) => g.id === "neverball")!;
    const ready = levels["set-easy"] + levels["set-medium"] + levels["set-hard"];
    const more = levels["set-mym"] + levels["set-mym2"] + levels["set-fwp"] + levels["set-tones"];
    for (const text of [game.description, localize(game, "en").description]) {
      expect(text).toContain(String(ready));
      expect(text).toContain(String(more));
      expect(text).toContain(String(levels["course-putt"]));
    }
  });

  it("el manual de los rompecabezas está en el build: \"Full instructions\" no sale del juego", () => {
    const mines = readFileSync(local("/games/rompecabezas/js/mines.html"), "utf8");
    expect(mines).toContain('href="../doc/mines.html#mines"');
    expect(mines).not.toContain("chiark.greenend.org.uk/~sgtatham/puzzles/doc");
    expect(readFileSync(local("/games/rompecabezas/doc/mines.html"), "utf8")).toContain('<a href="../js/mines.html">Back to Mines</a>');
  });
});

describe("los links de licencia y de código de los builds alojados", () => {
  // Todo lo local que enlaza la ficha: tiene que existir, tener extensión
  // (el navegador lo muestra en vez de bajarlo) y llegar sin pasar por la
  // redirección de idioma del proxy.
  const links = openSourceGames.flatMap((g) => {
    const info = g.openSource!;
    return [info.licenseTextUrl, info.assetsLicenseUrl, info.buildScriptsUrl, g.licenseUrl]
      .filter((u): u is string => typeof u === "string" && u.startsWith("/"))
      .map((u) => ({ id: g.id, url: u }));
  });

  it("hay links locales que revisar", () => {
    expect(links.length).toBeGreaterThanOrEqual(openSourceGames.length * 2);
  });

  it("cada link local existe, termina en .txt o .html y el proxy lo deja pasar", async () => {
    const [pages] = proxyConfig.matcher.map((m) => pathToRegexp(m));
    for (const { id, url } of links) {
      expect(existsSync(local(url)), `${id}: ${url}`).toBe(true);
      expect(url, `${id}: ${url}`).toMatch(/\.(txt|html)$/);
      const decision = await decideRoute({
        host: "stellargame.vercel.app",
        pathname: url,
        gamesHost: null,
        devGames: false,
        known: new Set(games.map((g) => g.id)),
        isRemoved: () => false,
      });
      // O el proxy no lo ve (archivo con extensión), o lo deja pasar tal cual.
      if (pages.test(url)) expect(decision, `${id}: ${url}`).toEqual({ kind: "next" });
      expect(decision.kind, `${id}: ${url}`).toBe("next");
    }
  });

  it("los links externos van a páginas, no a URLs para clonar", () => {
    for (const g of openSourceGames) {
      for (const u of [g.openSource!.upstreamUrl, g.repoUrl, g.licenseUrl].filter((x): x is string => !!x)) {
        expect(new URL(u, "https://stellargame.vercel.app").pathname, `${g.id}: ${u}`).not.toMatch(/\.git$/);
      }
    }
  });
});

describe("los juegos open source en inglés", () => {
  const SPANISH = /\b(y|de|del|la|el|los|las|sin|con|fuente|colaboradores|proyecto|repositorio|declara|imágenes|figuras|es|pero)\b/i;

  it("título, autor, titular y aclaraciones de licencia no quedan en español", () => {
    for (const g of openSourceGames) {
      const en = localize(g, "en");
      const info = en.openSource!;
      for (const [field, text] of Object.entries({
        title: en.title,
        author: en.author?.name ?? "",
        holder: info.holder,
        assetsLicense: info.assetsLicense,
        codeLicenseNote: info.codeLicenseNote ?? "",
      })) {
        expect(SPANISH.exec(text)?.[0], `${g.id}.${field}: ${text}`).toBeUndefined();
      }
    }
  });

  it("los títulos en español tienen su versión en inglés, sin cambiar el id", () => {
    expect(localize(openSourceGames.find((g) => g.id === "cuatro-en-linea")!, "en").title).toBe("Four in a Row");
    expect(localize(openSourceGames.find((g) => g.id === "rompecabezas")!, "en").title).toBe("Simon Tatham's Puzzles");
    expect(localize(openSourceGames.find((g) => g.id === "rompecabezas")!, "es").title).toBe("Rompecabezas de Simon Tatham");
  });
});

describe("géneros", () => {
  it("todos los juegos usan géneros de la lista cerrada", () => {
    for (const g of games) for (const genre of g.genres) expect(GENRES, `${g.id}: ${genre}`).toContain(genre);
  });
});
