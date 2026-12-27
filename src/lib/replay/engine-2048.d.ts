export type Direction = 0 | 1 | 2 | 3;

export interface Game2048 {
  /** Exponentes (0 vacía, 1 = 2, 2 = 4...). La celda es `x * 4 + y`. */
  board: Uint8Array;
  rng: number[];
  score: number;
  count: number;
  maxExponent: number;
  over: boolean;
  start: { cell: number; exponent: number }[];
}

export interface Step2048 {
  slides: { from: number; to: number; exponent: number }[];
  merges: { cell: number; exponent: number }[];
  spawn: { cell: number; exponent: number };
}

export interface Replay2048 {
  score: number;
  count: number;
  maxTile: number;
  over: boolean;
  badges: number;
  board: Uint8Array;
}

export const SIZE: number;
export const MAX_MOVES: number;
export const BADGE_EXPONENTS: number[];
export function create(seedHex: string): Game2048;
export function move(game: Game2048, direction: number): Step2048 | null;
export function replay(seedHex: string, bytes: Uint8Array, count: number): Replay2048;
export function badges(maxExponent: number): number;
export function encodeMoves(moves: ArrayLike<number>): Uint8Array;
export function decodeMoves(bytes: Uint8Array, count: number): number[];
