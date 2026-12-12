/**
 * Rankings del hub: la forma de los datos y las reglas, sin nada de red ni de
 * almacenamiento. Lo usan el servidor (para guardar y ordenar) y los tests.
 *
 * Hay una tabla por juego. Cada jugador (una dirección de Stellar) tiene una
 * sola fila: su mejor puntaje. El ranking de una categoría y el general no se
 * guardan: se calculan sumando los puntos que da el puesto en cada juego, que
 * es la única forma justa de comparar puntajes de juegos distintos.
 */

export type RankingRow = { name: string; score: number; at: number };

/** Tabla de un juego: mejor puntaje por dirección. */
export type GameTable = { v: 1; players: Record<string, RankingRow> };

/** Una fila ya ordenada, lista para mostrar. */
export type RankedEntry = {
  rank: number;
  /** Dirección completa: identifica al jugador (es pública en la red). */
  player: string;
  name: string;
  score: number;
  at: number;
};

/** Una fila del ranking por puntos (categoría o general). */
export type PointsEntry = {
  rank: number;
  player: string;
  name: string;
  points: number;
  /** En cuántos juegos sumó. */
  games: number;
};

export const EMPTY_TABLE: GameTable = { v: 1, players: {} };

/** Filas que se guardan por juego. Al pasarse, se caen las de menor puntaje. */
export const MAX_PLAYERS = 500;
export const MAX_NAME = 24;
/** Tope por defecto de un puntaje; un juego puede declarar el suyo. */
export const DEFAULT_MAX_SCORE = 1_000_000_000;

/**
 * Dirección reservada para la sonda de monitoreo: el chequeo semanal escribe
 * y lee con ella para probar el camino completo. Nunca aparece en un ranking.
 */
export const PROBE_ADDRESS = `G${"A".repeat(55)}`;

/** Cuenta clásica (G...) o smart account (C...) de Stellar, en strkey. */
export function isAddress(value: unknown): value is string {
  return typeof value === "string" && /^[GC][A-Z2-7]{55}$/.test(value);
}

export function shortAddress(address: string) {
  return `${address.slice(0, 4)}…${address.slice(-4)}`;
}

/** Nombre para mostrar: sin caracteres de control, sin espacios de más, corto. */
export function cleanName(value: unknown, address: string) {
  const raw = typeof value === "string" ? value : "";
  const clean = raw
    .replace(/\s+/g, " ")
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202f\ufeff]/g, "")
    .trim()
    .slice(0, MAX_NAME)
    .trim();
  return clean || shortAddress(address);
}

/** Un puntaje guardable: entero, no negativo y dentro del tope del juego. */
export function cleanScore(value: unknown, max = DEFAULT_MAX_SCORE): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  const score = Math.floor(value);
  return score >= 0 && score <= max ? score : null;
}

/** Lee una tabla guardada sin confiar en su forma. Lo que no encaja se descarta. */
export function parseTable(data: unknown): GameTable {
  if (!data || typeof data !== "object") return EMPTY_TABLE;
  const players = (data as { players?: unknown }).players;
  if (!players || typeof players !== "object" || Array.isArray(players)) return EMPTY_TABLE;
  const out: GameTable["players"] = {};
  for (const [address, row] of Object.entries(players as Record<string, unknown>)) {
    if (!isAddress(address) || !row || typeof row !== "object") continue;
    const r = row as Record<string, unknown>;
    const score = cleanScore(r.score);
    if (score === null) continue;
    out[address] = { name: cleanName(r.name, address), score, at: typeof r.at === "number" ? r.at : 0 };
  }
  return { v: 1, players: out };
}

/**
 * Anota un puntaje. Sólo cambia la tabla si supera la marca del jugador (o si
 * es su primera). Devuelve la tabla nueva, o null si no hay nada que guardar.
 */
export function mergeScore(table: GameTable, player: string, row: RankingRow): GameTable | null {
  const before = table.players[player];
  if (before && row.score <= before.score) return null;
  const players = { ...table.players, [player]: row };
  const addresses = Object.keys(players);
  if (addresses.length > MAX_PLAYERS) {
    addresses.sort((a, b) => compareRows(players[a], players[b]));
    for (const address of addresses.slice(MAX_PLAYERS)) delete players[address];
    // La marca nueva puede ser justo la que queda afuera.
    if (!players[player]) return null;
  }
  return { v: 1, players };
}

/** Mayor puntaje primero; a igual puntaje, quien lo hizo antes. */
function compareRows(a: RankingRow, b: RankingRow) {
  return b.score - a.score || a.at - b.at;
}

/** La tabla de un juego, ordenada. A igual puntaje comparten el puesto. */
export function rankGame(table: GameTable, { includeProbe = false } = {}): RankedEntry[] {
  const rows = Object.entries(table.players)
    .filter(([player]) => includeProbe || player !== PROBE_ADDRESS)
    .sort(([, a], [, b]) => compareRows(a, b));
  let rank = 0;
  let lastScore = Number.NaN;
  return rows.map(([player, row], i) => {
    if (row.score !== lastScore) rank = i + 1;
    lastScore = row.score;
    return { rank, player, name: row.name, score: row.score, at: row.at };
  });
}

/**
 * Puntos que da un puesto en un juego: 100 al primero y bajando, con un piso
 * para que todo el que juega sume algo.
 */
export function rankPoints(rank: number) {
  const top = [100, 80, 65, 55, 50, 45, 40, 35, 30, 25];
  return top[rank - 1] ?? 10;
}

/**
 * Ranking por puntos a partir de las tablas de varios juegos: el de una
 * categoría (sus juegos) o el general (todos).
 */
export function rankByPoints(tables: GameTable[]): PointsEntry[] {
  const totals = new Map<string, { name: string; points: number; games: number; at: number }>();
  for (const table of tables) {
    for (const entry of rankGame(table)) {
      const current = totals.get(entry.player);
      // Se muestra el nombre más reciente que usó el jugador.
      const newer = !current || entry.at >= current.at;
      totals.set(entry.player, {
        name: newer ? entry.name : current.name,
        points: (current?.points ?? 0) + rankPoints(entry.rank),
        games: (current?.games ?? 0) + 1,
        at: Math.max(current?.at ?? 0, entry.at),
      });
    }
  }
  const rows = [...totals.entries()].sort(([, a], [, b]) => b.points - a.points || b.games - a.games || a.at - b.at);
  let rank = 0;
  let lastPoints = Number.NaN;
  return rows.map(([player, row], i) => {
    if (row.points !== lastPoints) rank = i + 1;
    lastPoints = row.points;
    return { rank, player, name: row.name, points: row.points, games: row.games };
  });
}
