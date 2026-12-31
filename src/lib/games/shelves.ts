import { generalGames, getGame } from "./catalog";
import { trailerOf } from "./trailers";
import type { GameManifest } from "./types";

/**
 * Los estantes de la portada, por el rato que tenés y no por género: el género
 * ya está en el catálogo. Cada juego está en uno solo. Uno nuevo que nadie
 * ubicó cae en el último, así nunca falta en la portada.
 */
export type ShelfKey = "quick" | "long" | "classics";

const SHELVES: Record<ShelfKey, string[]> = {
  /** Se entienden en diez segundos y se cierran sin culpa. */
  quick: ["2048", "apagon", "panal", "cuatro-en-linea", "rompecabezas"],
  /** Crecen mientras los mirás, y cuando no. */
  long: ["a-dark-room", "evolve", "particle-clicker", "space-tokens"],
  /** Salieron para escritorio hace años. */
  classics: ["neverball", "hex-a-hop", "pingus", "passage"],
};

/** Los que abren la portada, en orden: primero los hechos en la casa, después los que se aprenden al vuelo. */
const FEATURED = ["human-vs-bots", "space-tokens", "martiall", "panal", "2048"];

const pick = (ids: string[]) => ids.map(getGame).filter((g): g is GameManifest => g !== undefined);

/** La portada abre con un juego en movimiento: los que tienen tráiler van adelante, sin cambiar el orden entre ellos. */
export const heroGames = pick(FEATURED).sort((a, b) => Number(trailerOf(b.id) !== null) - Number(trailerOf(a.id) !== null));

export function shelf(key: ShelfKey): GameManifest[] {
  if (key !== "classics") return pick(SHELVES[key]);
  const placed = new Set([...Object.values(SHELVES).flat(), ...FEATURED]);
  return [...pick(SHELVES.classics), ...generalGames.filter((g) => !placed.has(g.id))];
}
