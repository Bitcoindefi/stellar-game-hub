import type { PlayerProgress } from "@/lib/progress";
import { games, generalGames, getGame, relatedGames, shelfOf } from "./catalog";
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

/**
 * Qué jugar después de este, sin volver a la tienda: primero los parecidos,
 * después los que se entienden al vuelo. Los que el jugador todavía no abrió
 * van adelante, y en una pantalla táctil los que se juegan bien con el dedo.
 * Como los parecidos, no salen de la sección: un juego de "Juegos" nunca lleva
 * a uno Web3. Tampoco ofrece uno que no abre adentro del hub. Si en su sección
 * no hay otro, van los de "Juegos".
 */
export function nextGames(
  game: GameManifest,
  { progress = {}, removed = new Set(), touch = false, limit = 4 }: { progress?: PlayerProgress; removed?: ReadonlySet<string>; touch?: boolean; limit?: number } = {},
): GameManifest[] {
  const mine = shelfOf(game);
  const pool = new Set([...relatedGames(game, games.length), ...shelf("quick"), ...heroGames, ...games]);
  const later = (g: GameManifest) => (progress[g.id]?.plays ? 2 : 0) + (touch && g.touch !== "yes" ? 1 : 0);
  const open = [...pool].filter((g) => g.id !== game.id && g.embeddable !== false && !removed.has(g.id));
  const near = open.filter((g) => shelfOf(g) === mine);
  return (near.length > 0 ? near : open.filter((g) => shelfOf(g) === "juegos"))
    .sort((a, b) => later(a) - later(b))
    .slice(0, limit);
}
