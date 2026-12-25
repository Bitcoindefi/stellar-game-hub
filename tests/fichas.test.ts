import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import { games } from "@/lib/games/catalog";
import { hubGames } from "@/lib/games/hub-games";
import { EN } from "@/lib/games/i18n";
import { openSourceGames } from "@/lib/games/open-source";
import { portGames } from "@/lib/games/ports";
import type { CaptureSettings, GameManifest, GameText } from "@/lib/games/types";

/**
 * Una ficha por archivo: así dos ramas que tocan juegos distintos no chocan.
 * Lo de un juego va en su ficha y en su receta, no en un archivo compartido.
 */
const ROOT = path.resolve(import.meta.dirname, "..");
const FICHAS = path.join(ROOT, "src/lib/games/fichas");
const RECIPES = path.join(ROOT, "ports/web-imports/recipes");
const names = (dir: string, ext: string) =>
  readdirSync(dir)
    .filter((f) => f.endsWith(ext))
    .map((f) => f.slice(0, -ext.length))
    .sort();

type Ficha = { game: GameManifest; en: GameText; capture?: CaptureSettings };
const load = (id: string): Promise<Ficha> => import(pathToFileURL(path.join(FICHAS, `${id}.ts`)).href);

const listed = [...hubGames, ...openSourceGames, ...portGames];

describe("fichas", () => {
  it("cada juego propio o alojado tiene su archivo, y no sobra ninguno", () => {
    expect(names(FICHAS, ".ts")).toEqual(listed.map((g) => g.id).sort());
  });

  it("el archivo se llama como el id, y el catálogo y los textos en inglés salen de ahí", async () => {
    for (const id of names(FICHAS, ".ts")) {
      const ficha = await load(id);
      expect(ficha.game.id).toBe(id);
      expect(games.find((g) => g.id === id), id).toEqual(ficha.game);
      expect(EN[id], id).toEqual(ficha.en);
    }
  });

  it("los pasos de captura sacan al menos una captura", async () => {
    for (const id of names(FICHAS, ".ts")) {
      const { capture } = await load(id);
      if (capture?.steps) expect(capture.steps.some((s) => "shot" in s), id).toBe(true);
    }
  });
});

describe("recetas de importación", () => {
  it("cada juego open source alojado tiene la suya, con el mismo id y el commit de su ficha", () => {
    expect(names(RECIPES, ".py")).toEqual(openSourceGames.map((g) => g.id).sort());
    for (const g of openSourceGames) {
      const recipe = readFileSync(path.join(RECIPES, `${g.id}.py`), "utf8");
      expect(recipe, g.id).toContain(`id="${g.id}"`);
      expect(recipe, g.id).toContain(g.openSource!.commit!);
    }
  });

  it("importar no deja __pycache__ en el repo", () => {
    for (const dir of [path.dirname(RECIPES), RECIPES]) expect(existsSync(path.join(dir, "__pycache__")), dir).toBe(false);
  });
});
