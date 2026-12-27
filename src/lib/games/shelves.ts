import { generalGames, getGame } from "./catalog";
import type { GameManifest } from "./types";

/**
 * Los estantes de la portada, por el rato que tenés y no por género: el género
 * ya está en el catálogo. Cada juego está en uno solo. Uno nuevo que nadie
 * ubicó cae en el último, así nunca falta en la portada.
 */
export type ShelfKey = "quick" | "long" | "classics";

const SHELVES: Record<ShelfKey, string[]> = {
  /** Se entienden en diez segundos y se cierran sin culpa. */
  quick: ["2048", "panal", "cuatro-en-linea", "rompecabezas"],
  /** Crecen mientras los mirás, y cuando no. */
  long: ["a-dark-room", "evolve", "particle-clicker", "space-tokens"],
  /** Salieron para escritorio hace años. */
  classics: ["neverball", "hex-a-hop", "pingus", "passage"],
};

/** Los que abren la portada, en orden: hechos en la casa, y uno que se aprende al vuelo. */
const FEATURED = ["human-vs-bots", "space-tokens", "neverball", "2048", "panal"];

const pick = (ids: string[]) => ids.map(getGame).filter((g): g is GameManifest => g !== undefined);

export const heroGames = pick(FEATURED);

export function shelf(key: ShelfKey): GameManifest[] {
  if (key !== "classics") return pick(SHELVES[key]);
  const placed = new Set([...Object.values(SHELVES).flat(), ...FEATURED]);
  return [...pick(SHELVES.classics), ...generalGames.filter((g) => !placed.has(g.id))];
}
