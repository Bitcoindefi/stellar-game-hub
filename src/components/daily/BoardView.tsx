"use client";

import { useEffect, useMemo, useState } from "react";
import { movesFromText } from "@/lib/daily/moves";
import * as engine from "@/lib/replay/engine-2048";

/** Los colores de las fichas de 2048, por exponente. Son del juego, no del sistema del hub. */
const TILES = ["", "#eee4da", "#ede0c8", "#f2b179", "#f59563", "#f67c5f", "#f65e3b", "#edcf72", "#edcc61", "#edc850", "#edc53f", "#edc22e"];

/** Un tablero de 2048 quieto. Es una ilustración: lo que importa siempre está escrito al lado. */
export function BoardView({ board, className = "" }: { board: ArrayLike<number>; className?: string }) {
  return (
    <div aria-hidden="true" className={`@container ${className}`}>
      <div className="grid aspect-square auto-cols-fr grid-flow-col grid-rows-4 gap-[3cqw] rounded-(--radius-screen) bg-surface-2 p-[3cqw]">
        {Array.from({ length: 16 }, (_, cell) => {
          const exponent = board[cell];
          const text = exponent ? String(2 ** exponent) : "";
          return (
            <span key={cell} className="@container grid place-items-center rounded-(--radius-control) bg-surface-3" style={exponent ? { background: TILES[exponent] ?? "#5c5647" } : undefined}>
              <span
                className="score leading-none"
                style={{ fontSize: `${[0, 50, 44, 36, 29, 23][text.length] ?? 20}cqw`, color: exponent > 2 && exponent < 7 ? "#fff" : exponent > 11 ? "#f5f5f5" : "#4b443b" }}
              >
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
