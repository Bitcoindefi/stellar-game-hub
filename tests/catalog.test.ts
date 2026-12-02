import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  allGenres,
  featuredGames,
  games,
  gamesByGenre,
  getGame,
  relatedGames,
  searchGames,
  zkGamingWinners,
} from "@/lib/games/catalog";
import { getScreens, primaryImage } from "@/lib/games/screens";
import screensManifest from "@/lib/games/screens.json";
import { isExternal } from "@/lib/games/types";

const PUBLIC = path.resolve(import.meta.dirname, "..", "public");

describe("catálogo", () => {
  it("no repite ids y todos sirven como segmento de URL", () => {
    const ids = games.map((g) => g.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it("cada juego apunta a una URL https o a un build local", () => {
    for (const g of games) {
      if (isExternal(g)) expect(() => new URL(g.entry), g.id).not.toThrow();
      else expect(g.entry, g.id).toMatch(/^\/games\//);
      expect(g.entry.startsWith("http://"), `${g.id} usa http sin TLS`).toBe(false);
    }
  });

  it("los links de cada ficha son URLs válidas", () => {
    for (const g of games) {
      for (const url of [g.author.url, g.licenseUrl, g.repoUrl, g.websiteUrl, g.cover.image]) {
        if (url) expect(url, g.id).toMatch(/^https:\/\//);
      }
    }
  });

  it("todos tienen lo que la tienda muestra", () => {
    for (const g of games) {
      expect(g.title.trim(), g.id).not.toBe("");
      expect(g.tagline.trim(), g.id).not.toBe("");
      expect(g.description.length, g.id).toBeGreaterThan(40);
      expect(g.genres.length, g.id).toBeGreaterThan(0);
      expect(g.cover.from, g.id).toMatch(/^#[0-9a-f]{6}$/i);
      expect(g.cover.to, g.id).toMatch(/^#[0-9a-f]{6}$/i);
      if (g.releasedAt) expect(Number.isNaN(Date.parse(g.releasedAt)), g.id).toBe(false);
    }
  });

  it("los logros de un juego no repiten id, y sólo los declara un juego con SDK", () => {
    for (const g of games) {
      const ids = g.achievements.map((a) => a.id);
      expect(new Set(ids).size, g.id).toBe(ids.length);
      if (ids.length) expect(g.sdk, g.id).toBe(true);
    }
  });

  it("hay destacados para la marquesina", () => {
    expect(featuredGames.length).toBeGreaterThanOrEqual(2);
  });

  it("el podio de ZK Gaming sale en orden de puesto", () => {
    expect(zkGamingWinners.map((g) => g.id)).toEqual(["chickenz", "xray-games", "stellar-poker", "cosmic-coder", "zkarcade"]);
  });

  it("los géneros van del que más juegos tiene al que menos", () => {
    const counts = allGenres.map((genre) => gamesByGenre(genre).length);
    expect(counts.every((n) => n > 0)).toBe(true);
    expect(counts).toEqual([...counts].sort((a, b) => b - a));
  });

  it("getGame devuelve undefined para un id que no existe", () => {
    expect(getGame("runa")?.title).toBe("Runa");
    expect(getGame("no-existe")).toBeUndefined();
  });
});

describe("búsqueda", () => {
  it("sin texto devuelve todo el catálogo", () => {
    expect(searchGames("   ")).toHaveLength(games.length);
  });

  it("no distingue mayúsculas ni tildes", () => {
    expect(searchGames("RUNA").map((g) => g.id)).toContain("runa");
    expect(searchGames("exploracion").map((g) => g.id)).toContain("space-tokens");
    expect(searchGames("Exploración").map((g) => g.id)).toEqual(searchGames("exploracion").map((g) => g.id));
  });

  it("pone primero a los que coinciden por título", () => {
    expect(searchGames("poker")[0].title.toLowerCase()).toContain("poker");
  });

  it("busca también por autor", () => {
    expect(searchGames("kalepail").map((g) => g.id)).toEqual(["kalien"]);
  });

  it("devuelve vacío si nada coincide", () => {
    expect(searchGames("zzzz-no-existe")).toEqual([]);
  });
});

describe("juegos parecidos", () => {
  it("nunca incluye al propio juego y respeta el límite", () => {
    for (const g of games) {
      const related = relatedGames(g, 4);
      expect(related.length).toBeLessThanOrEqual(4);
      expect(related.map((r) => r.id)).not.toContain(g.id);
      for (const r of related) expect(r.genres.some((x) => g.genres.includes(x)), `${g.id} -> ${r.id}`).toBe(true);
    }
  });
});

describe("capturas", () => {
  const known = new Set(games.map((g) => g.id));

  it("el manifiesto sólo nombra juegos del catálogo", () => {
    for (const id of Object.keys(screensManifest)) expect(known.has(id), id).toBe(true);
  });

  it("cada captura del manifiesto existe en public/", () => {
    for (const g of games) {
      const { wide, tall } = getScreens(g.id);
      for (const file of [...wide, ...(tall ? [tall] : [])]) {
        expect(file, g.id).toMatch(new RegExp(`^/screens/${g.id}/`));
        expect(existsSync(path.join(PUBLIC, file)), file).toBe(true);
      }
    }
  });

  it("un juego sin capturas cae a su arte propio, y si no tiene, a null", () => {
    const fake = { ...games[0], id: "sin-capturas", cover: { ...games[0].cover, image: undefined } };
    expect(primaryImage(fake)).toBeNull();
    expect(primaryImage({ ...fake, cover: { ...fake.cover, image: "https://example.com/a.png" } })).toBe("https://example.com/a.png");
  });
});
