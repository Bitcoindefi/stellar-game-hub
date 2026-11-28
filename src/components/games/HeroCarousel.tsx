"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { GameManifest } from "@/lib/games/types";
import { CoverArt } from "./CoverArt";

const ROTATE_MS = 7000;

/**
 * Destacados: banner grande a la izquierda y la lista de títulos a la derecha,
 * con rotación automática que se frena al pasar el mouse.
 */
export function HeroCarousel({ games }: { games: GameManifest[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const active = games[index];

  useEffect(() => {
    if (paused || games.length < 2) return;
    const t = setTimeout(() => setIndex((i) => (i + 1) % games.length), ROTATE_MS);
    return () => clearTimeout(t);
  }, [index, paused, games.length]);

  if (!active) return null;

  return (
    <section
      className="grid gap-4 lg:grid-cols-[1fr_240px]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-surface-2 sm:aspect-[16/8]">
        {games.map((g, i) => (
          <div
            key={g.id}
            aria-hidden={i !== index}
            className={`absolute inset-0 transition-opacity duration-700 ${i === index ? "opacity-100" : "opacity-0"}`}
          >
            <CoverArt game={g} variant="hero" />
          </div>
        ))}
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-5 sm:p-8">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">Destacado</p>
          <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-5xl">{active.title}</h1>
          <p className="mt-2 max-w-md text-sm text-white/80 sm:text-base">{active.tagline}</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              href={`/play/${active.id}`}
              className="rounded-lg bg-accent px-6 py-3 text-sm font-extrabold text-accent-ink hover:brightness-95"
            >
              Jugar gratis
            </Link>
            <Link
              href={`/games/${active.id}`}
              className="rounded-lg bg-white/10 px-6 py-3 text-sm font-bold text-white backdrop-blur hover:bg-white/20"
            >
              Ver detalles
            </Link>
          </div>
        </div>
      </div>

      <ol className="no-scrollbar flex gap-2 overflow-x-auto lg:flex-col lg:overflow-visible">
        {games.map((g, i) => (
          <li key={g.id} className="shrink-0 lg:shrink">
            <button
              type="button"
              onClick={() => setIndex(i)}
              aria-current={i === index}
              className={`relative flex w-56 items-center gap-3 overflow-hidden rounded-xl p-2.5 text-left transition-colors lg:w-full ${
                i === index ? "bg-surface-3" : "hover:bg-surface-2"
              }`}
            >
              <span className="h-16 w-12 shrink-0 overflow-hidden rounded-md">
                <CoverArt game={g} />
              </span>
              <span className="text-sm font-bold leading-tight">{g.title}</span>
              {i === index && !paused && (
                <span
                  key={index}
                  className="absolute inset-y-0 left-0 -z-0 bg-white/5"
                  style={{ animation: `hero-progress ${ROTATE_MS}ms linear forwards` }}
                />
              )}
            </button>
          </li>
        ))}
      </ol>
      <style>{`@keyframes hero-progress { from { width: 0 } to { width: 100% } }`}</style>
    </section>
  );
}
