import type { GameManifest } from "./types";
import manifest from "./screens.json";

/**
 * Capturas reales de cada juego. Las saca `pnpm capture:screens` (Playwright)
 * y `pnpm screens:manifest` deja acá el listado de lo que hay en
 * `public/screens/<id>/`. Un juego sin capturas usa su arte (`cover.image`) o
 * la portada generada.
 */
export type GameScreens = {
  /** Capturas 16:9 de escritorio, en el orden en que se muestran. */
  wide: string[];
  /** Captura vertical (celular), si hay. */
  tall: string | null;
};

const screens = manifest as Record<string, GameScreens | undefined>;
const NONE: GameScreens = { wide: [], tall: null };

export function getScreens(gameId: string): GameScreens {
  return screens[gameId] ?? NONE;
}

/** Imagen principal del juego: la primera captura o, si no hay, su arte propio. */
export function primaryImage(game: GameManifest): string | null {
  return getScreens(game.id).wide[0] ?? game.cover.image ?? null;
}

/** Todo lo que se puede mostrar en la galería de la página del juego. */
export function galleryImages(game: GameManifest): string[] {
  const { wide, tall } = getScreens(game.id);
  return [...wide, ...(tall ? [tall] : [])];
}
