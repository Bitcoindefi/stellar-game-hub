import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { games } from "@/lib/games/catalog";
import { hostedSaves, type OriginConfig } from "@/lib/games/frame-policy";
import { EN, GENRES } from "@/lib/games/i18n";
import { requiresSourceOffer, section } from "@/lib/games/labels";
import { openSourceGames } from "@/lib/games/open-source";
import type { GameManifest } from "@/lib/games/types";

const PUBLIC = path.resolve(import.meta.dirname, "..", "public");
const local = (url: string) => path.join(PUBLIC, url);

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

  it("ningún build carga analytics ni anuncios", () => {
    for (const g of openSourceGames) {
      const html = readFileSync(local(g.entry), "utf8");
      expect(html, g.id).not.toMatch(/googletagmanager|google-analytics|adsbygoogle|googlesyndication/);
    }
  });

  it("los nombres que la investigación pidió cambiar no aparecen", () => {
    const shown = (g: GameManifest) => [g.title, g.tagline, EN[g.id]?.tagline ?? ""].join(" ");
    for (const g of openSourceGames) expect(shown(g), g.id).not.toMatch(/tetris|connect ?four|cern/i);
    expect(readFileSync(local("/games/panal/index.html"), "utf8")).not.toMatch(/tetris|<title>Hextris/i);
    expect(readFileSync(local("/games/cuatro-en-linea/index.html"), "utf8")).not.toMatch(/connect four/i);
    expect(games.map((g) => g.id)).not.toContain("tower-game");
  });
});

describe("géneros", () => {
  it("todos los juegos usan géneros de la lista cerrada", () => {
    for (const g of games) for (const genre of g.genres) expect(GENRES, `${g.id}: ${genre}`).toContain(genre);
  });
});
