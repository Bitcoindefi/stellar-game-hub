import * as engine from "@/lib/replay/engine-2048";

/**
 * Las jugadas de una partida, como viajan entre el juego y el hub (base64url
 * sin relleno) y como las guarda el contrato (bytes). El formato está en
 * docs/verified-runs.md.
 */

/** Los caracteres base64url que ocupan `bytes` bytes, sin relleno. */
const textLength = (bytes: number) => Math.ceil((bytes * 4) / 3);

/** Bytes que tienen que tener `count` jugadas de dos bits. */
export const movesLength = (count: number) => Math.ceil(count / 4);

/** Una cantidad de jugadas que el contrato puede aceptar. */
export function isMoveCount(count: unknown): count is number {
  return Number.isInteger(count) && (count as number) >= 1 && (count as number) <= engine.MAX_MOVES;
}

/** true si `moves` tiene la forma exacta de `count` jugadas empaquetadas. No dice si la partida es legal. */
export function isPackedMoves(moves: unknown, count: number): moves is string {
  return typeof moves === "string" && moves.length === textLength(movesLength(count)) && /^[A-Za-z0-9_-]+$/.test(moves);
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

export type LocalReplay = { score: number; count: number; maxTile: number; over: boolean; badges: number };

/**
 * Vuelve a jugar la partida con el motor compartido, el mismo que usa el juego
 * y las mismas reglas que el contrato. null si no es una partida legal en ese
 * tablero: ahí no hay nada que firmar.
 */
export function replayRun(seed: string, moves: string, count: number): LocalReplay | null {
  try {
    const { score, maxTile, over, badges } = engine.replay(seed, movesFromText(moves), count);
    return { score, count, maxTile, over, badges };
  } catch {
    return null;
  }
}

/** true si `longer` es la misma partida que `shorter`, seguida de más jugadas. */
export function continuesRun(longer: { moves: string; count: number }, shorter: { moves: string; count: number }): boolean {
  if (longer.count < shorter.count) return false;
  try {
    const a = engine.decodeMoves(movesFromText(longer.moves), longer.count);
    const b = engine.decodeMoves(movesFromText(shorter.moves), shorter.count);
    return b.every((move, i) => a[i] === move);
  } catch {
    return false;
  }
}
