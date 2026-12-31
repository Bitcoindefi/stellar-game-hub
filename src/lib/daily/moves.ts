import { replayGame, type Replayed } from "@/lib/replay/games";

/**
 * Las jugadas de una partida, como viajan entre el juego y el hub (base64url
 * sin relleno) y como las guarda el contrato (bytes). El formato está en
 * docs/verified-runs.md, y cuánto ocupa una jugada lo dice cada juego
 * (lib/replay/games.ts).
 */

/** Los caracteres base64url que ocupan `bytes` bytes, sin relleno. */
const textLength = (bytes: number) => Math.ceil((bytes * 4) / 3);

/** Una cantidad de jugadas que el contrato puede aceptar en ese juego. */
export function isMoveCount(gameId: string, count: unknown): count is number {
  const game = replayGame(gameId);
  return game !== null && Number.isInteger(count) && (count as number) >= 1 && (count as number) <= game.maxMoves;
}

/** true si `moves` tiene la forma exacta de `count` jugadas empaquetadas. No dice si la partida es legal. */
export function isPackedMoves(gameId: string, moves: unknown, count: number): moves is string {
  const game = replayGame(gameId);
  return game !== null && typeof moves === "string" && moves.length === textLength(game.bytes(count)) && /^[A-Za-z0-9_-]+$/.test(moves);
}

export function movesToText(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Los bytes de un texto base64url. Tira un error si no es base64url. */
export function movesFromText(text: string): Uint8Array {
  const binary = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}

export type LocalReplay = Replayed & { count: number };

/**
 * Vuelve a jugar la partida con el motor compartido, el mismo que usa el juego
 * y las mismas reglas que el contrato. null si no es una partida legal en ese
 * tablero: ahí no hay nada que firmar.
 */
export function replayRun(gameId: string, seed: string, moves: string, count: number): LocalReplay | null {
  try {
    const played = replayGame(gameId)?.replay(seed, movesFromText(moves), count);
    if (!played) return null;
    const { score, over, badges, maxTile } = played;
    return { score, count, over, badges, ...(maxTile === undefined ? {} : { maxTile }) };
  } catch {
    return null;
  }
}

/** true si `longer` es la misma partida que `shorter`, seguida de más jugadas. */
export function continuesRun(gameId: string, longer: { moves: string; count: number }, shorter: { moves: string; count: number }): boolean {
  const game = replayGame(gameId);
  if (!game || longer.count < shorter.count) return false;
  try {
    const a = game.decode(movesFromText(longer.moves), longer.count);
    const b = game.decode(movesFromText(shorter.moves), shorter.count);
    return b.every((move, i) => a[i] === move);
  } catch {
    return false;
  }
}
