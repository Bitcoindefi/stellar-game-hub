import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { SAMPLE_RUN, sampleAt } from "@/lib/daily/sample";
import { games, generalGames, getGame } from "@/lib/games/catalog";
import { coverIds, coverOf } from "@/lib/games/covers";
import { gistIds, gistOf } from "@/lib/games/gist";
import { galleryImages, getScreens } from "@/lib/games/screens";
import { heroGames, shelf, type ShelfKey } from "@/lib/games/shelves";

const PUBLIC = path.resolve(__dirname, "../public");

describe("tapas", () => {
  it("cada tapa es de un juego del catálogo y su archivo existe", () => {
    for (const id of coverIds) {
      expect(getGame(id), id).toBeDefined();
      const cover = coverOf(id)!;
      const files = [cover.src, ...(cover.srcSet?.split(", ").map((part) => part.split(" ")[0]) ?? [])];
      for (const file of files) expect(existsSync(path.join(PUBLIC, file)), file).toBe(true);
    }
  });

  it("no sobra ningún archivo en public/covers", () => {
    const ids = new Set(coverIds);
    const extra = readdirSync(path.join(PUBLIC, "covers")).filter((file) => !ids.has(file.replace(/(-640)?\.(svg|webp)$/, "")));
    expect(extra).toEqual([]);
  });

  it("todos los juegos de la sección Juegos tienen la suya", () => {
    expect(generalGames.filter((g) => !coverOf(g.id)).map((g) => g.id)).toEqual([]);
  });

  it("las dibujadas no llevan texto, scripts ni nada de afuera", () => {
    for (const file of readdirSync(path.join(PUBLIC, "covers")).filter((f) => f.endsWith(".svg"))) {
      const svg = readFileSync(path.join(PUBLIC, "covers", file), "utf8");
      expect(svg, file).not.toMatch(/<(text|script|image|foreignObject)|href=|url\((?!#)/i);
    }
  });
});

describe("estantes de la portada", () => {
  const keys: ShelfKey[] = ["quick", "long", "classics"];

  it("ningún juego está en dos estantes", () => {
    const ids = keys.flatMap((key) => shelf(key).map((g) => g.id));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("ningún juego de la sección Juegos queda afuera de la portada", () => {
    const shown = new Set([...keys.flatMap((key) => shelf(key)), ...heroGames].map((g) => g.id));
    expect(generalGames.filter((g) => !shown.has(g.id)).map((g) => g.id)).toEqual([]);
  });
});

describe("qué vas a hacer", () => {
  it("son tres frases en cada idioma, de juegos que existen", () => {
    for (const id of gistIds) {
      expect(getGame(id), id).toBeDefined();
      for (const lang of ["es", "en"] as const) expect(gistOf(id, lang), id).toHaveLength(3);
    }
  });

  it("los de la sección Juegos las tienen todos", () => {
    expect(generalGames.filter((g) => !gistOf(g.id, "es")).map((g) => g.id)).toEqual([]);
  });
});

describe("la cinta de la portada", () => {
  it("es una partida que el contrato vuelve a jugar en sus pruebas", () => {
    const { legal } = JSON.parse(readFileSync(path.resolve(__dirname, "../contracts/vectors/2048.json"), "utf8"));
    const vector = legal.find((run: { name: string }) => run.name === "marathon, 200 moves");
    expect({ seed: vector.seed, moves: vector.moves, count: vector.count, score: vector.score }).toEqual({ ...SAMPLE_RUN });
    expect(sampleAt(SAMPLE_RUN.count).score).toBe(SAMPLE_RUN.score);
  });
});

describe("capturas en inglés", () => {
  it("la galería usa las del idioma de la página, si las hay", () => {
    for (const game of games) {
      const { en } = getScreens(game.id);
      expect(galleryImages(game, "en").every((src) => src.startsWith("/screens/en/")), game.id).toBe(Boolean(en) || galleryImages(game, "en").length === 0);
      for (const src of galleryImages(game, "en")) expect(existsSync(path.join(PUBLIC, src)), src).toBe(true);
    }
  });
});
