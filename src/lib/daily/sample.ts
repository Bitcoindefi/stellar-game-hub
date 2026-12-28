import * as engine from "@/lib/replay/engine-2048";

/**
 * Una partida de verdad para mostrar la cinta andando: "marathon, 200 moves",
 * una de las que el contrato vuelve a jugar en sus pruebas
 * (contracts/vectors/2048.json). Un test comprueba que siga siendo la misma.
 */
export const SAMPLE_RUN = {
  seed: "664d54c6c1ab837782bec37efc303ab6823fbeb4afd0bbae4f4cae3023ad0673",
  moves: "4003175eb0c00dcdf8dcc5c4b0d41e310ab7cbce47bc3337ecece2e33eee004bcdc83c23b2e3e0ee3b828fbf0ef00fe23be0",
  count: 200,
  score: 2668,
} as const;

export const sampleMoves: number[] = engine.decodeMoves(
  Uint8Array.from(SAMPLE_RUN.moves.match(/../g)!, (byte) => parseInt(byte, 16)),
  SAMPLE_RUN.count,
);

/**
 * La de Apagón: "shortest solution 5", también de las que el contrato vuelve a
 * jugar en sus pruebas (contracts/vectors/lights-out.json). `moves` va en base64url.
 */
export const SAMPLE_LIGHTS = {
  seed: "0ac146149da38c72dcb4b4b1227fe3dfed515888de63544424f75707089466bb",
  moves: "AgQJCg4QFhc",
  count: 8,
  score: 100,
} as const;

/** Una partida lista para pasar por la cinta. */
export type TapeRun = { seed: string; moves: number[]; count: number; score: number };

export const sampleTape: TapeRun = { ...SAMPLE_RUN, moves: sampleMoves };

/** El tablero y el puntaje de una partida después de `count` jugadas. */
export function boardAfter(run: TapeRun, count: number) {
  const game = engine.create(run.seed);
  for (let i = 0; i < count; i++) engine.move(game, run.moves[i]);
  return game;
}
