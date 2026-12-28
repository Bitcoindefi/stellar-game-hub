export interface LightsOutGame {
  /** Las ventanas prendidas, un bit por celda (`fila * 5 + columna`). */
  lights: number;
  /** La solución más corta, como conjunto de celdas. */
  solution: number;
  /** Cuántos toques lleva esa solución. */
  par: number;
  moves: number[];
}

export interface LightsOutReplay {
  score: number;
  count: number;
  over: boolean;
  badges: number;
  par: number;
}

export const SIZE: number;
export const CELLS: number;
export const MAX_MOVES: number;
export const PERFECT: number;
export function flips(cell: number): number;
export function countBits(bits: number): number;
export function start(cells: number): LightsOutGame;
export function create(seedHex: string): LightsOutGame;
export function move(game: LightsOutGame, cell: number): boolean;
export function score(game: LightsOutGame): number;
export function replay(seedHex: string, bytes: Uint8Array, count: number): LightsOutReplay;
