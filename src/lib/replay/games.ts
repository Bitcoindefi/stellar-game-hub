import * as twenty48 from "./engine-2048";
import * as lightsOut from "./engine-lights-out";

/**
 * Los juegos que un contrato sabe volver a jugar, con el mismo motor que usa
 * cada uno. Es lo único que el Desafío diario necesita saber de las reglas:
 * cuántas jugadas puede haber, cómo viajan y qué puntaje dan. Cómo sumar uno
 * está en contracts/README.md, "Show it in the hub".
 */

/** Lo que sale de volver a jugar una partida. */
export type Replayed = {
  score: number;
  over: boolean;
  /** Un bit por logro, los mismos que da el contrato. */
  badges: number;
  /** La ficha más alta. Sólo en 2048. */
  maxTile?: number;
};

export type ReplayGame = {
  /** Más jugadas que éstas, el contrato no las acepta. */
  maxMoves: number;
  /** Los bytes que ocupan `count` jugadas empaquetadas. */
  bytes(count: number): number;
  /** Las jugadas, una por una. */
  decode(packed: Uint8Array, count: number): number[];
  /** Tira un error si no es una partida legal en ese tablero. */
  replay(seed: string, packed: Uint8Array, count: number): Replayed;
};

const TWENTY48: ReplayGame = {
  maxMoves: twenty48.MAX_MOVES,
  // Cuatro direcciones: dos bits por jugada.
  bytes: (count) => Math.ceil(count / 4),
  decode: twenty48.decodeMoves,
  replay: twenty48.replay,
};

const LIGHTS_OUT: ReplayGame = {
  maxMoves: lightsOut.MAX_MOVES,
  // Veinticinco ventanas: un byte por toque.
  bytes: (count) => count,
  decode: (packed, count) => Array.from(packed.subarray(0, count)),
  replay: lightsOut.replay,
};

const GAMES = new Map<string, ReplayGame>([
  ["2048", TWENTY48],
  // La página de prueba del protocolo (games/dev-games.ts) juega al 2048.
  ["_diario", TWENTY48],
  ["apagon", LIGHTS_OUT],
]);

/** null si ese juego no tiene partidas que se puedan volver a jugar. */
export const replayGame = (gameId: string): ReplayGame | null => GAMES.get(gameId) ?? null;
