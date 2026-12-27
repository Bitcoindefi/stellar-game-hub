"use client";

import { useEffect, useRef, useState } from "react";
import { SAMPLE_RUN, sampleAt, sampleMoves } from "@/lib/daily/sample";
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
const HOLE = 6.8;
/** Dónde va cada dirección del motor (0 arriba, 1 derecha, 2 abajo, 3 izquierda). */
const TRACK = [36.5, 88, 67.5, 16];
/** Los agujeritos de arrastre, entre la segunda y la tercera pista. */
const FEED = 52;
const TURN = [0, 90, 180, -90];

const STEP_MS = 320;
const START = 74;

const hole = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;

/**
 * Hace correr la partida de muestra mientras `ref` está a la vista. Con "menos
 * movimiento" no corre: queda a mitad de camino, que es una partida igual.
 */
export function useSampleRun<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [run, setRun] = useState(() => sampleAt(START));

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let playing = sampleAt(START);
    let rest = 0;
    let timer: ReturnType<typeof setInterval> | undefined;
    const tick = () => {
      if (document.hidden) return;
      if (playing.count >= SAMPLE_RUN.count) {
        // Terminó: se deja mirar el resultado y vuelve a empezar.
        if (++rest < 9) return;
        rest = 0;
        playing = sampleAt(0);
      } else {
        engine.move(playing, sampleMoves[playing.count]);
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
  }, []);

  return { ref, run };
}

/**
 * La tira. `at` es la jugada que está en el lector y `reader`, a qué altura
 * está el lector. Es una ilustración: lo que importa siempre está escrito al
 * lado.
 */
export function Tape({ at, reader, rows = 44, className = "" }: { at: number; reader: number; rows?: number; className?: string }) {
  const above = Math.ceil(reader / PITCH) + 1;
  let holes = "";
  let feed = "";
  for (let k = -above; k < rows; k++) {
    const y = reader + k * PITCH;
    feed += hole(FEED, y, 1.9);
    const move = sampleMoves[at - 1 + k];
    if (move !== undefined) holes += hole(TRACK[move], y, HOLE);
  }
  const now = at > 0 ? sampleMoves[at - 1] : undefined;
  return (
    <div aria-hidden="true" className={`relative ${className}`} style={{ width: WIDTH }}>
      <Slit className="top-0" />
      <div className="absolute inset-x-0 bottom-0.5 top-0.5 overflow-hidden bg-accent">
        <svg key={at} width={WIDTH} height={reader + rows * PITCH} className="cinta-avanza absolute left-0 top-0 fill-bg">
          <path d={feed} />
          <path d={holes} />
        </svg>
      </div>
      <div className="absolute -left-2 -right-2 rounded-full bg-[#0f0f0f]" style={{ top: reader - 17, height: 34 }}>
        <svg width={WIDTH + 16} height="34" viewBox={`-8 0 ${WIDTH + 16} 34`}>
          {TRACK.map((x, move) => (
            <g key={move} transform={`translate(${x} 17)`}>
              <circle r={move === now ? 11 : 3} fill={move === now ? "#fdda24" : "#4a4458"} />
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
  return <span className={`absolute -left-2.5 -right-2.5 z-[1] h-1 rounded-full bg-[#0f0f0f] ${className}`} />;
}
