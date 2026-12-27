import * as engine from "@/lib/replay/engine-2048";

/**
 * Un tablero a medio jugar para ilustrar el día: cambia cada día y sale del
 * motor de verdad, pero no es el de nadie. El de cada jugador lo da el contrato.
 */
export function dayBoard(day: number): Uint8Array {
  const game = engine.create((day * 2_654_435_761).toString(16).padStart(64, "9").slice(-64));
  for (let i = 0; i < 140 && !game.over; i++) {
    if (![2, 3, 1, 0].some((direction) => engine.move(game, direction))) break;
  }
  return game.board;
}
