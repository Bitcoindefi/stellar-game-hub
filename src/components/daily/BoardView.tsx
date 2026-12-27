"use client";

import { useEffect, useMemo, useState } from "react";
import { movesFromText } from "@/lib/daily/moves";
import * as engine from "@/lib/replay/engine-2048";

/** Los colores de las fichas, por exponente: papel y tinta. Son los del 2048 del hub (ports/web-imports/extra/2048). */
const INK = "#14292b";
const TILES: [string, string][] = [
  ["#102d30", INK],
  ["#f3e8cd", INK],
  ["#ecd49b", INK],
  ["#f3b65b", INK],
  ["#f0944a", INK],
  ["#e66f3c", INK],
  ["#c23a22", "#fff3d6"],
  ["#f4a3a0", INK],
  ["#b0305f", "#fff3d6"],
  ["#8fd0b5", INK],
  ["#5fb0d9", INK],
  ["#ffc93c", INK],
  ["#ffffff", "#c23a22"],
  ["#14181a", "#ffc93c"],
];

/** Un tablero de 2048 quieto. Es una ilustración: lo que importa siempre está escrito al lado. */
export function BoardView({ board, className = "" }: { board: ArrayLike<number>; className?: string }) {
  return (
    <div aria-hidden="true" className={`@container ${className}`}>
      <div className="grid aspect-square auto-cols-fr grid-flow-col grid-rows-4 gap-[2.6cqw] rounded-(--radius-screen) bg-[#17393c] p-[3.4cqw]">
        {Array.from({ length: 16 }, (_, cell) => {
          const exponent = board[cell];
          const text = exponent ? String(2 ** exponent) : "";
          const [paper, ink] = TILES[exponent] ?? TILES[13];
          return (
            <span key={cell} className="@container grid place-items-center rounded-[8%]" style={{ background: paper, color: ink }}>
              <span className="cifra" style={{ fontSize: `${[0, 58, 50, 38, 30, 24][text.length] ?? 20}cqw` }}>
                {text}
              </span>
            </span>
          );
        })}
      </div>
    </div>
  );
}

/** El tablero de una semilla después de jugar `count` jugadas de una partida. */
function boardAt(seed: string, moves: number[], count: number) {
  const game = engine.create(seed);
  for (let i = 0; i < count; i++) engine.move(game, moves[i]);
  return game;
}

/** Cuánto dura la repetición, tenga las jugadas que tenga. */
const PLAY_MS = 5200;

/**
 * Las jugadas de una partida, vueltas a hacer a toda velocidad: es lo que está
 * haciendo el contrato mientras se espera. Al terminar queda el tablero final.
 * Con "menos movimiento" se muestra directamente ese.
 */
export function RunReplay({ seed, moves, count, className }: { seed: string; moves: string; count: number; className?: string }) {
  const list = useMemo(() => engine.decodeMoves(movesFromText(moves), count), [moves, count]);
  const [game, setGame] = useState(() => boardAt(seed, list, 0));

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const frame = requestAnimationFrame(() => setGame(boardAt(seed, list, list.length)));
      return () => cancelAnimationFrame(frame);
    }
    const playing = engine.create(seed);
    const start = performance.now();
    let frame = 0;
    let last = 0;
    const step = (now: number) => {
      const target = Math.min(list.length, Math.floor(((now - start) / PLAY_MS) * list.length));
      while (playing.count < target) engine.move(playing, list[playing.count]);
      // Unos quince cuadros por segundo: más no se llega a ver, y gasta batería.
      if (now - last > 66 || target === list.length) {
        last = now;
        setGame({ ...playing, board: playing.board.slice() });
      }
      if (target < list.length) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [seed, list]);

  return (
    <div className={className}>
      <BoardView board={game.board} />
      <p aria-hidden="true" className="score mt-2 text-center text-sm text-muted">
        {game.count} / {count}
      </p>
    </div>
  );
}
