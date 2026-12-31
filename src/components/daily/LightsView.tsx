"use client";

import { useEffect, useMemo, useState } from "react";
import { movesFromText } from "@/lib/daily/moves";
import * as engine from "@/lib/replay/engine-lights-out";

/** Los colores del edificio de Apagón (public/games/apagon/style.css), de día y a oscuras. */
const BRICK = ["#c2563f", "#3b2740"];
const STONE = ["#ecd3a8", "#55476a"];
const LAMPS = ["#ffd34d", "#ffc163", "#ffe08a", "#ffd34d", "#f7b04a", "#a6dbe6"];
/** Las estrellas que asoman a medida que se apaga: dónde, en porcentaje, y de qué tamaño. */
const STARS = [
  [6, 10, 2],
  [17, 4, 1.4],
  [31, 7, 1],
  [48, 3, 2],
  [66, 6, 1.2],
  [82, 4, 2.2],
  [94, 11, 1.4],
  [4, 34, 1.2],
  [96, 38, 1.8],
  [3, 62, 1.6],
  [97, 66, 1.2],
];

/** El edificio, con las ventanas de `lights` prendidas. Es una ilustración: lo que importa siempre está escrito al lado. */
export function LightsView({ lights, pressed = null, className = "" }: { lights: number; /** La ventana que se acaba de tocar. */ pressed?: number | null; className?: string }) {
  const night = 1 - engine.countBits(lights) / engine.CELLS;
  const shade = ([day, dark]: string[]) => `color-mix(in oklab, ${day}, ${dark} ${Math.round(night * 88)}%)`;
  const stone = shade(STONE);
  return (
    <div aria-hidden="true" className={`@container ${className}`}>
      <div className="relative overflow-hidden rounded-(--radius-screen) bg-[#121731] px-[11cqw] pt-[13cqw]">
        {STARS.map(([x, y, size]) => (
          <span
            key={`${x}-${y}`}
            className="absolute rounded-full bg-[#fdf3dd] transition-opacity duration-500"
            style={{ left: `${x}%`, top: `${y}%`, width: `${size}cqw`, height: `${size}cqw`, opacity: night * night }}
          />
        ))}
        <div className="relative -mx-[2.5cqw] h-[3.5cqw] rounded-[2px] transition-colors duration-500" style={{ background: stone }} />
        <div className="relative grid grid-cols-5 gap-x-[2.8cqw] gap-y-[3.3cqw] px-[4cqw] pb-[5cqw] pt-[4.5cqw] transition-colors duration-500" style={{ background: shade(BRICK) }}>
          {Array.from({ length: engine.CELLS }, (_, cell) => (
            <span
              key={cell}
              className={`aspect-[0.94] rounded-b-[2px] rounded-t-[4.5cqw] border-[0.9cqw] border-b-[1.9cqw] transition-[background-color,border-color,scale] duration-200 ${pressed === cell ? "scale-110" : ""}`}
              style={{ background: (lights >> cell) & 1 ? LAMPS[(cell * 7) % LAMPS.length] : "#222b52", borderColor: pressed === cell ? "#ffffff" : stone }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

/** Cuánto se mira cada toque: tranquilo en la portada del desafío, y de corrido mientras contesta el contrato. */
const STEP_MS = 750;
const HURRY_MS = 5200;
/** Cuántos toques de descanso hay entre una vuelta y otra. */
const REST = 5;

/**
 * Los toques de una partida, uno por uno, hasta que el edificio queda a oscuras.
 * Con `loop` vuelve a empezar. Con "menos movimiento" no corre: queda el final,
 * o el principio si es la que da vueltas.
 */
export function LightsRun({
  seed,
  moves,
  count,
  loop = false,
  caption,
  className,
}: {
  seed: string;
  /** En base64url. */
  moves: string;
  count: number;
  loop?: boolean;
  /** Lo que se escribe abajo después de `done` toques. */
  caption: (done: number) => React.ReactNode;
  className?: string;
}) {
  const cells = useMemo(() => Array.from(movesFromText(moves).subarray(0, count)), [moves, count]);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const frame = requestAnimationFrame(() => setTick(loop ? 0 : cells.length));
      return () => cancelAnimationFrame(frame);
    }
    const every = loop ? STEP_MS : Math.min(STEP_MS, HURRY_MS / cells.length);
    const timer = setInterval(() => {
      if (!document.hidden) setTick((n) => (n < cells.length ? n + 1 : loop ? (n + 1) % (cells.length + REST) : n));
    }, every);
    return () => clearInterval(timer);
  }, [cells, loop]);

  const done = Math.min(tick, cells.length);
  const lights = useMemo(() => {
    const game = engine.create(seed);
    for (let i = 0; i < done; i++) engine.move(game, cells[i]);
    return game.lights;
  }, [seed, cells, done]);

  return (
    <div className={className}>
      <LightsView lights={lights} pressed={tick > 0 && tick <= cells.length ? cells[tick - 1] : null} />
      {caption(done)}
    </div>
  );
}
