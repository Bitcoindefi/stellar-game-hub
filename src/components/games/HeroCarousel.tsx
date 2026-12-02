"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { GameManifest } from "@/lib/games/types";
import { walletLabel } from "@/lib/games/labels";
import { CoverArt } from "./CoverArt";

const ROTATE_MS = 8000;
const SWIPE_PX = 48;

/**
 * La marquesina: la captura del destacado a todo el ancho, con su título como
 * cartel, y abajo la tira de destacados para saltar de uno a otro.
 *
 * Rota sola, pero se frena mientras el jugador la mira de cerca: con el mouse
 * encima, con el foco adentro, al tocarla, con la pestaña oculta o si el
 * sistema pide menos movimiento. En celular se pasa deslizando.
 */
export function HeroCarousel({ games }: { games: GameManifest[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchX = useRef<number | null>(null);
  const active = games[index];

  useEffect(() => {
    if (paused || games.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => {
      clearTimeout(timer);
      if (document.visibilityState === "visible") {
        timer = setTimeout(() => setIndex((i) => (i + 1) % games.length), ROTATE_MS);
      }
    };
    schedule();
    document.addEventListener("visibilitychange", schedule);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", schedule);
    };
  }, [index, paused, games.length]);

  if (!active) return null;

  const go = (step: number) => setIndex((i) => (i + step + games.length) % games.length);
  const wallet = walletLabel(active);

  return (
    <section
      aria-roledescription="carrusel"
      aria-label="Juegos destacados"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setPaused(false);
      }}
    >
      <div
        className="relative -mx-4 aspect-[4/5] overflow-hidden bg-surface-2 sm:mx-0 sm:aspect-[16/9] sm:rounded-(--radius-panel) lg:aspect-[21/9]"
        onTouchStart={(e) => {
          touchX.current = e.touches[0].clientX;
          setPaused(true);
        }}
        onTouchEnd={(e) => {
          const start = touchX.current;
          touchX.current = null;
          if (start === null) return;
          const dx = e.changedTouches[0].clientX - start;
          if (Math.abs(dx) > SWIPE_PX) go(dx < 0 ? 1 : -1);
        }}
      >
        {games.map((g, i) => (
          <div
            key={g.id}
            aria-hidden={i !== index}
            className={`absolute inset-0 transition-opacity duration-500 ${i === index ? "opacity-100" : "opacity-0"}`}
          >
            <CoverArt game={g} variant="hero" priority={i === 0} tallOnPhone />
          </div>
        ))}
        {/* Velo para que el cartel se lea sobre cualquier captura. */}
        <div className="absolute inset-0 bg-gradient-to-t from-bg from-30% via-bg/85 via-55% to-transparent to-80% sm:bg-gradient-to-r sm:from-bg/95 sm:from-0% sm:via-bg/60 sm:via-50% sm:to-transparent sm:to-100%" />

        <div className="absolute inset-x-0 bottom-0 p-5 sm:inset-y-0 sm:flex sm:max-w-[34rem] sm:flex-col sm:justify-end sm:p-8 lg:p-10" aria-live="polite">
          <p className="text-sm font-semibold text-muted">
            {active.genres.slice(0, 2).join(", ")}
            {wallet && `, ${wallet.toLowerCase()}`}
          </p>
          <h1 className="marquee mt-2 text-[clamp(3rem,14vw,5.5rem)]">{active.title}</h1>
          <p className="mt-3 max-w-md text-base text-text/85">{active.tagline}</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              href={`/play/${active.id}`}
              className="rounded-lg bg-accent px-7 py-3 text-base font-bold text-accent-ink hover:brightness-95"
            >
              Jugar
            </Link>
            <Link
              href={`/games/${active.id}`}
              className="rounded-lg bg-text/10 px-6 py-3 text-base font-semibold text-text backdrop-blur hover:bg-text/20"
            >
              Ver ficha
            </Link>
          </div>
        </div>
      </div>

      <ol className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:grid sm:auto-cols-fr sm:grid-flow-col sm:px-0">
        {games.map((g, i) => (
          <li key={g.id} className="shrink-0 sm:min-w-0">
            <button
              type="button"
              onClick={() => setIndex(i)}
              aria-current={i === index}
              aria-label={`Destacado ${i + 1} de ${games.length}: ${g.title}`}
              className={`relative flex w-44 items-center gap-3 overflow-hidden rounded-lg p-2 text-left transition-colors sm:w-full ${
                i === index ? "bg-surface-2" : "hover:bg-surface"
              }`}
            >
              <span className="h-10 w-16 shrink-0 overflow-hidden rounded-[4px] ring-1 ring-white/10">
                <CoverArt game={g} alt="" />
              </span>
              <span className={`heading truncate text-sm ${i === index ? "text-text" : "text-muted"}`}>{g.title}</span>
              {i === index && !paused && games.length > 1 && (
                <span
                  key={index}
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-accent"
                  style={{ animation: `marquee-progress ${ROTATE_MS}ms linear forwards` }}
                />
              )}
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}
