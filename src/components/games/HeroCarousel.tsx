"use client";

import { useEffect, useRef, useState } from "react";
import type { GameManifest } from "@/lib/games/types";
import { localize } from "@/lib/games/i18n";
import { trailerOf } from "@/lib/games/trailers";
import { useVisibleGames } from "@/lib/takedowns/client";
import { useLang, useT } from "@/components/i18n/I18nProvider";
import { Link } from "@/components/i18n/Link";
import { IconPlay } from "@/components/shell/icons";
import { CoverArt } from "./CoverArt";
import { GameTagLine } from "./GameCard";
import { Trailer } from "./Trailer";

const SWIPE_PX = 48;

/**
 * Los destacados: una ventana grande con el juego en movimiento, y debajo una
 * tira de ventanas chicas para cambiar. En pantallas anchas el nombre y el
 * botón entran por la esquina de la ventana; en el celular van abajo, porque
 * ahí la imagen es chica y se la deja entera.
 *
 * No pasa solo de un juego al otro: cambia cuando alguien lo pide. Lo que se
 * mueve es el juego.
 */
export function HeroCarousel({ games: all, label, className = "" }: { games: GameManifest[]; label?: string; className?: string }) {
  // Sin los dados de baja (ver src/lib/takedowns/client.ts).
  const games = useVisibleGames(all);
  const lang = useLang();
  const t = useT();
  const [index, setIndex] = useState(0);
  const touchX = useRef<number | null>(null);
  // El video espera a que la página termine: primero se ve todo, después se mueve.
  const [started, setStarted] = useState(false);
  useEffect(() => {
    const start = () => setStarted(true);
    if (document.readyState === "complete") {
      const timer = setTimeout(start, 200);
      return () => clearTimeout(timer);
    }
    window.addEventListener("load", start, { once: true });
    return () => window.removeEventListener("load", start);
  }, []);

  if (games.length === 0) return null;
  // Si una baja achicó la lista, el índice puede haber quedado afuera.
  const active = localize(games[index % games.length], lang);
  const go = (step: number) => setIndex((i) => (i + step + games.length) % games.length);

  return (
    <section aria-label={label ?? t.hero.label} className={`min-w-0 ${className}`}>
      <div className="relative -mx-4 md:mx-0">
        <div
          className="ventana ventana-izq aspect-video w-full max-md:rounded-none md:max-h-[calc(100svh-16.5rem)] md:min-h-72"
          onTouchStart={(e) => {
            touchX.current = e.touches[0].clientX;
          }}
          onTouchEnd={(e) => {
            const start = touchX.current;
            touchX.current = null;
            if (start === null) return;
            const dx = e.changedTouches[0].clientX - start;
            if (Math.abs(dx) > SWIPE_PX) go(dx < 0 ? 1 : -1);
          }}
        >
          <Link href={`/games/${active.id}`} aria-label={active.title} tabIndex={-1} className="block h-full w-full">
            <CoverArt key={active.id} game={active} priority alt="" sizes="(min-width: 1280px) 920px, 100vw" />
          </Link>
          {/* El video deja pasar el clic al link de abajo; su botón de pausa, no. */}
          {started && trailerOf(active.id) && (
            <div className="pointer-events-none absolute inset-0 [&_button]:pointer-events-auto">
              <Trailer key={active.id} id={active.id} mode="view" still={false} className="h-full w-full" />
            </div>
          )}
        </div>
        <div className="muesca muesca-izq hidden max-w-[70%] pr-7 pt-4 lg:block">
          <Caption game={active} />
        </div>
      </div>
      <div className="mt-4 lg:hidden">
        <Caption game={active} />
      </div>

      {games.length > 1 && (
        <ul className="mt-4 grid auto-cols-fr grid-flow-col gap-2 md:gap-3">
          {games.map((g, i) => {
            const current = i === index % games.length;
            return (
              <li key={g.id}>
                <button
                  type="button"
                  onClick={() => setIndex(i)}
                  aria-pressed={current}
                  aria-label={t.hero.item(i + 1, games.length, localize(g, lang).title)}
                  className="group block min-h-11 w-full cursor-pointer rounded-(--radius-screen)"
                >
                  <span className="ventana ventana-izq block aspect-video max-md:aspect-[4/3]">
                    <CoverArt game={g} alt="" sizes="180px" />
                  </span>
                  <span className={`mt-1.5 block h-1.5 rounded-full ${current ? "bg-on" : "bg-transparent group-hover:bg-hueco"}`} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function Caption({ game }: { game: GameManifest }) {
  const t = useT();
  return (
    <div aria-live="polite">
      <h2 className="title text-[2.125rem] md:text-[2.5rem]">{game.title}</h2>
      <p className="mt-1.5 max-w-[58ch] leading-snug text-muted">{game.tagline}</p>
      {game.chain && <GameTagLine game={game} compact className="mt-1 text-sm" />}
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1">
        <Link href={`/play/${game.id}`} className="btn btn-primary btn-lg min-w-40 max-sm:flex-1" aria-label={t.common.playGame(game.title)}>
          <IconPlay size={18} />
          {t.common.play}
        </Link>
        <Link href={`/games/${game.id}`} className="link inline-flex min-h-11 items-center font-semibold">
          {t.ux.home.about}
        </Link>
      </div>
    </div>
  );
}
