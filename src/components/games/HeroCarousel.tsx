"use client";

import { useEffect, useRef, useState } from "react";
import type { GameManifest } from "@/lib/games/types";
import { localize } from "@/lib/games/i18n";
import { useVisibleGames } from "@/lib/takedowns/client";
import { useLang, useT } from "@/components/i18n/I18nProvider";
import { Link } from "@/components/i18n/Link";
import { CoverArt } from "./CoverArt";
import { GameIcon, GameTagLine } from "./GameCard";

const ROTATE_MS = 8000;
const SWIPE_PX = 48;

/**
 * Destacados. La captura va limpia, sin texto encima; debajo, pegada a la
 * imagen, una barra sólida con el ícono, el título y los botones. En pantallas
 * anchas, a la derecha queda la lista de destacados, donde el activo se va
 * llenando hasta que pasa al siguiente. En celular se pasa deslizando.
 *
 * La rotación se frena mientras el jugador mira de cerca: con el mouse
 * encima, con el foco adentro, al tocar, con la pestaña oculta o si el sistema
 * pide menos movimiento.
 */
export function HeroCarousel({ games: all, label }: { games: GameManifest[]; label?: string }) {
  // Sin los dados de baja (ver src/lib/takedowns/client.ts).
  const games = useVisibleGames(all);
  const lang = useLang();
  const t = useT();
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
  // Si una baja achicó la lista, el índice puede haber quedado afuera.
  const active = localize(games[index % games.length], lang);
  const go = (step: number) => setIndex((i) => (i + step + games.length) % games.length);

  return (
    <section
      aria-roledescription="carousel"
      aria-label={label ?? t.hero.label}
      className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_14rem] xl:grid-cols-[minmax(0,1fr)_16rem]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setPaused(false);
      }}
    >
      <div className="overflow-hidden rounded-(--radius-panel) bg-surface">
        <div
          className="relative aspect-video bg-surface-2"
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
            <Link
              key={g.id}
              href={`/games/${g.id}`}
              aria-hidden={i !== index}
              tabIndex={i === index ? 0 : -1}
              aria-label={localize(g, lang).title}
              className={`absolute inset-0 ${i === index ? "" : "invisible"}`}
            >
              <CoverArt game={g} priority={i === 0} alt="" />
            </Link>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4 sm:p-5" aria-live="polite">
          <GameIcon game={active} />
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-lg font-medium sm:text-xl">{active.title}</h2>
            <p className="mt-0.5 truncate text-sm text-muted sm:hidden">{active.author.name}</p>
            <p className="mt-0.5 hidden truncate text-sm text-muted sm:block">{active.tagline}</p>
            <div className="mt-0.5 hidden sm:block">
              <GameTagLine game={active} className="text-sm text-muted" />
            </div>
          </div>
          {/* Celular: el botón chico de la fila. Pantallas anchas: los dos botones completos. */}
          <Link href={`/play/${active.id}`} className="btn btn-get shrink-0 sm:hidden" aria-label={t.common.playGame(active.title)}>
            {t.common.play}
          </Link>
          <div className="hidden shrink-0 gap-2 sm:flex">
            <Link href={`/games/${active.id}`} className="btn btn-secondary">
              {t.common.details}
            </Link>
            <Link href={`/play/${active.id}`} className="btn btn-primary min-w-32">
              {t.common.playNow}
            </Link>
          </div>
        </div>
      </div>

      {/* Celular y tablet: puntos para saltar de uno a otro. */}
      <div className="-mt-1 flex justify-center gap-2 lg:hidden">
        {games.map((g, i) => (
          <button
            key={g.id}
            type="button"
            onClick={() => setIndex(i)}
            aria-label={t.hero.item(i + 1, games.length, localize(g, lang).title)}
            aria-current={i === index}
            className="grid h-6 w-6 place-items-center"
          >
            <span className={`block h-1.5 w-1.5 rounded-full ${i === index ? "bg-text" : "bg-surface-3"}`} />
          </button>
        ))}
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
                className={`relative flex h-full w-full items-center gap-3 overflow-hidden rounded-(--radius-panel) px-3 py-2 text-left ${
                  current ? "bg-surface-2" : "hover:bg-surface"
                }`}
              >
                {current && !paused && games.length > 1 && (
                  <span
                    key={index}
                    aria-hidden="true"
                    className="absolute inset-0 origin-left bg-surface-3"
                    style={{ animation: `hero-progress ${ROTATE_MS}ms linear forwards` }}
                  />
                )}
                <span className="relative">
                  <GameIcon game={g} size="sm" />
                </span>
                <span className={`relative line-clamp-2 text-sm leading-snug ${current ? "text-text" : "text-muted"}`}>{g.title}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
