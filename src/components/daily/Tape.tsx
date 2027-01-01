"use client";

import { useEffect, useRef, useState } from "react";
import { boardAfter, sampleMoves, type TapeRun } from "@/lib/daily/sample";
import * as engine from "@/lib/replay/engine-2048";

/*
 * La cinta: una partida de 2048, perforada. Cada renglón es una jugada y la
 * columna del agujero dice para qué lado fue: izquierda, arriba, abajo,
 * derecha. Es el mismo dato que el juego guarda y que el contrato lee; acá se
 * lo ve pasar por el lector mientras el tablero hace lo que dice.
 */

/** Ancho de la cinta y distancia entre jugadas, en px. */
const WIDTH = 104;
const PITCH = 20;
const HOLE = 13.6;
/** Dónde va cada dirección del motor (0 arriba, 1 derecha, 2 abajo, 3 izquierda). */
const TRACK = [36.5, 88, 67.5, 16];
/** Los agujeritos de arrastre, entre la segunda y la tercera pista. */
const FEED = 52;
const TURN = [0, 90, 180, -90];

const STEP_MS = 320;
/** Arranca con el tablero ya poblado y el final a la vista: faltando dos tercios, o esta cantidad si es larga. */
const TAIL = 126;
const startOf = (tape: TapeRun) => Math.max(Math.floor(tape.count * 0.37), tape.count - TAIL);

/** Un punto: un trazo sin largo que, con la punta redonda, se dibuja como un círculo. Mucho más corto que un arco. */
const dot = (x: number, y: number) => `M${x} ${y}h0`;

/**
 * Hace correr una partida mientras `ref` está a la vista, y al terminar vuelve
 * a empezar. Con "menos movimiento" no corre: queda a mitad de camino, que es
 * una partida igual. `tape` no puede cambiar entre dibujos sin cambiar de key.
 */
export function useTape<T extends HTMLElement>(tape: TapeRun) {
  const ref = useRef<T>(null);
  const [run, setRun] = useState(() => boardAfter(tape, startOf(tape)));

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let playing = boardAfter(tape, startOf(tape));
    let rest = 0;
    let timer: ReturnType<typeof setInterval> | undefined;
    const tick = () => {
      if (document.hidden) return;
      if (playing.count >= tape.count) {
        // Terminó: se deja mirar el resultado y vuelve a empezar.
        if (++rest < 9) return;
        rest = 0;
        playing = boardAfter(tape, 0);
      } else {
        engine.move(playing, tape.moves[playing.count]);
      }
      setRun({ ...playing, board: playing.board.slice() });
    };
    const observer = new IntersectionObserver(([entry]) => {
      clearInterval(timer);
      if (entry.isIntersecting) timer = setInterval(tick, STEP_MS);
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      clearInterval(timer);
    };
  }, [tape]);

  return { ref, run };
}

/**
 * La tira. `moves` son las jugadas, `at` es la jugada que está en el lector y `reader`, a qué altura
 * está el lector. Es una ilustración: lo que importa siempre está escrito al
 * lado.
 */
export function Tape({ moves, at, reader, rows = 44, className = "" }: { moves: number[]; at: number; reader: number; rows?: number; className?: string }) {
  const above = Math.ceil(reader / PITCH) + 1;
  let holes = "";
  let feed = "";
  for (let k = -above; k < rows; k++) {
    const y = reader + k * PITCH;
    feed += dot(FEED, y);
    const move = moves[at - 1 + k];
    if (move !== undefined) holes += dot(TRACK[move], y);
  }
  const now = at > 0 ? moves[at - 1] : undefined;
  return (
    <div aria-hidden="true" className={`relative ${className}`} style={{ width: WIDTH }}>
      <Slit className="top-0" />
      <div className="absolute inset-x-0 bottom-0.5 top-0.5 overflow-hidden bg-accent">
        <svg key={at} width={WIDTH} height={reader + rows * PITCH} className="cinta-avanza absolute left-0 top-0 stroke-bg" strokeLinecap="round">
          <path d={feed} strokeWidth="3.8" />
          <path d={holes} strokeWidth={HOLE} />
        </svg>
      </div>
      <div className="absolute -left-2 -right-2 rounded-full bg-canto" style={{ top: reader - 17, height: 34 }}>
        <svg width={WIDTH + 16} height="34" viewBox={`-8 0 ${WIDTH + 16} 34`}>
          {TRACK.map((x, move) => (
            <g key={move} transform={`translate(${x} 17)`}>
              <circle r={move === now ? 11 : 3} fill={move === now ? "#fdda24" : "var(--line-strong)"} />
              {move === now && <path d="M0-6.5 6 .5H2.2V6.5H-2.2V.5H-6Z" fill="#0f0f0f" transform={`rotate(${TURN[move]})`} />}
            </g>
          ))}
        </svg>
      </div>
      <Slit className="bottom-0" />
    </div>
  );
}

/** El tajo por el que la cinta entra y sale de la cartulina. */
function Slit({ className }: { className: string }) {
  return <span className={`absolute -left-2.5 -right-2.5 z-[1] h-1 rounded-full bg-canto ${className}`} />;
}

/** La partida de muestra acostada, de la primera jugada a la última, entre `from` y `to`. */
export function TapeStrip({ from, to, className = "" }: { from: number; to: number; className?: string }) {
  let holes = "";
  let feed = "";
  for (let i = from; i < to; i++) {
    const x = (i - from) * 10 + 5;
    holes += dot(x, Math.round(TRACK[sampleMoves[i]] * 0.7));
    feed += dot(x, 36);
  }
  return (
    <svg aria-hidden="true" viewBox={`0 0 ${(to - from) * 10} 73`} className={`block w-full bg-accent stroke-bg ${className}`} strokeLinecap="round">
      <path d={feed} strokeWidth="1.6" />
      <path d={holes} strokeWidth="6.8" />
    </svg>
  );
}
