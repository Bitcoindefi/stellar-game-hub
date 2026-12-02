"use client";

import { useEffect, useRef, useState } from "react";
import type { GameManifest } from "@/lib/games/types";
import { genreLabel, localize } from "@/lib/games/i18n";
import { useLang, useT } from "@/components/i18n/I18nProvider";
import { Link } from "@/components/i18n/Link";
import { CoverArt } from "./CoverArt";
import { useWalletLabel } from "./GameCard";

const ROTATE_MS = 8000;
const SWIPE_PX = 48;

/**
 * Destacados, como en un launcher: la captura grande a la izquierda y la lista
 * de títulos a la derecha, donde el activo se va llenando hasta que pasa al
 * siguiente. En celular la lista se vuelve puntos y se pasa deslizando.
 *
 * La rotación se frena mientras el jugador mira de cerca: con el mouse
 * encima, con el foco adentro, al tocar, con la pestaña oculta o si el sistema
 * pide menos movimiento.
 */
export function HeroCarousel({ games }: { games: GameManifest[] }) {
  const lang = useLang();
  const t = useT();
  const walletLabel = useWalletLabel();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchX = useRef<number | null>(null);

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

  if (games.length === 0) return null;
  const active = localize(games[index], lang);
  const go = (step: number) => setIndex((i) => (i + step + games.length) % games.length);

  return (
    <section
      aria-roledescription="carousel"
      aria-label={t.hero.label}
      className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_13.5rem] xl:grid-cols-[minmax(0,1fr)_15rem]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setPaused(false);
      }}
    >
      <div
        className="relative aspect-[4/5] overflow-hidden rounded-(--radius-panel) bg-surface-2 sm:aspect-video"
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
            <CoverArt game={g} shape="hero" priority={i === 0} alt="" />
          </div>
        ))}
        {/* Velo para que el texto se lea sobre cualquier captura. */}
        <div className="absolute inset-0 bg-gradient-to-t from-black from-20% via-black/85 via-50% to-transparent to-85% sm:bg-gradient-to-tr sm:from-black/90 sm:from-0% sm:via-black/35 sm:via-50% sm:to-transparent sm:to-100%" />

        <div className="absolute inset-x-0 bottom-0 p-5 sm:max-w-md sm:p-8" aria-live="polite">
          <p className="text-xs font-medium text-white/70">
            {active.genres.slice(0, 2).map((genre) => genreLabel(genre, lang)).join(", ")}
          </p>
          <h1 className="title mt-1.5 text-3xl sm:text-4xl">{active.title}</h1>
          <p className="mt-2 text-sm text-white/85 sm:text-[0.9375rem]">{active.tagline}</p>
          <p className="mt-4 text-[0.8125rem] font-medium text-white/70">{walletLabel(active)}</p>
          <div className="mt-3 flex flex-wrap gap-2.5">
            <Link href={`/play/${active.id}`} className="btn btn-primary btn-lg min-w-36">
              {t.common.playNow}
            </Link>
            <Link href={`/games/${active.id}`} className="btn btn-secondary btn-lg backdrop-blur">
              {t.common.details}
            </Link>
          </div>
        </div>

        {/* Celular: puntos en vez de la lista. */}
        <div className="absolute right-4 top-4 flex gap-1.5 lg:hidden">
          {games.map((g, i) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={t.hero.item(i + 1, games.length, g.title)}
              aria-current={i === index}
              className={`h-1.5 rounded-full transition-all ${i === index ? "w-5 bg-white" : "w-1.5 bg-white/45"}`}
            />
          ))}
        </div>
      </div>

      <ol className="hidden flex-col gap-1 lg:flex">
        {games.map((game, i) => {
          const g = localize(game, lang);
          const current = i === index;
          return (
            <li key={g.id} className="min-h-0 flex-1">
              <button
                type="button"
                onClick={() => setIndex(i)}
                aria-current={current}
                aria-label={t.hero.item(i + 1, games.length, g.title)}
                className={`relative flex h-full w-full items-center gap-3 overflow-hidden rounded-(--radius-panel) px-3 py-2 text-left transition-colors ${
                  current ? "bg-surface-2" : "hover:bg-surface"
                }`}
              >
                {current && !paused && games.length > 1 && (
                  <span
                    key={index}
                    aria-hidden="true"
                    className="absolute inset-0 origin-left bg-white/[0.07]"
                    style={{ animation: `hero-progress ${ROTATE_MS}ms linear forwards` }}
                  />
                )}
                <span className="relative aspect-[3/4] h-full max-h-14 shrink-0 overflow-hidden rounded-[4px] bg-surface-3">
                  <CoverArt game={g} shape="tall" alt="" />
                </span>
                <span className={`relative line-clamp-2 text-[0.8125rem] leading-snug ${current ? "font-semibold text-text" : "text-muted"}`}>
                  {g.title}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
