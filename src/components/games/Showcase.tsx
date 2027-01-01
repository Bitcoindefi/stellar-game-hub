"use client";

import { useEffect, useRef, useState } from "react";
import { genreLabel, localize } from "@/lib/games/i18n";
import { needsAgeGate } from "@/lib/games/labels";
import { trailerOf } from "@/lib/games/trailers";
import type { GameManifest } from "@/lib/games/types";
import { useVisibleGames } from "@/lib/takedowns/client";
import { useLang, useT } from "@/components/i18n/I18nProvider";
import { Link } from "@/components/i18n/Link";
import { IconPlay } from "@/components/shell/icons";
import { CoverArt } from "./CoverArt";
import { SoundTrailer } from "./SoundTrailer";
import { rememberVideos, useCalm } from "./useCalm";
import { usePageLoaded } from "./usePageLoaded";

const SWIPE_PX = 48;
/** Qué parte de la ventana tiene que verse para que el video corra. */
const IN_VIEW = 0.35;

/**
 * La vidriera: los juegos hechos en la casa, de a uno y a todo el ancho, con su
 * video andando. Cuando un video termina pasa al del juego que sigue, así el que
 * se queda mirando los ve todos.
 *
 * No cambia debajo de la mano de nadie: con el mouse en el nombre o en los
 * botones, o con el teclado adentro, el video vuelve a empezar en lugar de
 * pasar. Y cuando la persona elige uno de la tira, se queda ahí.
 *
 * Con el movimiento reducido o el ahorro de datos no arranca nada: queda la tapa
 * y un botón que dice lo que hace. Quien lo aprieta no tiene que volver a pedirlo
 * en la próxima visita (ver useCalm.ts).
 */
export function Showcase({ games: all, intro }: { games: GameManifest[]; intro: React.ReactNode }) {
  const games = useVisibleGames(all);
  const lang = useLang();
  const dict = useT();
  const t = dict.ux.home.showcase;
  const [index, setIndex] = useState(0);
  /** La persona eligió un juego: la vidriera deja de pasar sola. */
  const [chosen, setChosen] = useState(false);
  const [paused, setPaused] = useState(false);
  const [asked, setAsked] = useState(false);
  /** Mientras suena el tráiler largo, el de atrás no gasta. */
  const [resting, setResting] = useState(false);
  const [inView, setInView] = useState(true);
  const [failed, setFailed] = useState<string | null>(null);
  const calm = useCalm() && !asked;
  const loaded = usePageLoaded();
  const stage = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const holding = useRef(false);
  const touchX = useRef<number | null>(null);

  useEffect(() => {
    if (!stage.current) return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: IN_VIEW });
    observer.observe(stage.current);
    return () => observer.disconnect();
  }, []);

  const count = games.length;
  // Si una baja achicó la lista, el índice puede haber quedado afuera.
  const at = count > 0 ? index % count : 0;
  const game = count > 0 ? localize(games[at], lang) : null;
  const trailer = game ? trailerOf(game.id) : null;
  const shown = loaded && trailer !== null && !calm && failed !== game?.id;
  const running = shown && inView && !paused && !resting;

  useEffect(() => {
    const el = video.current;
    if (!el) return;
    // El navegador puede negarse a arrancar (modo de bajo consumo): queda la tapa.
    if (running) void el.play().catch(() => {});
    else el.pause();
  }, [running, game?.id]);

  if (!game) return null;

  const pick = (i: number) => {
    setChosen(true);
    setPaused(false);
    setIndex((i + count) % count);
  };
  const ended = () => {
    const el = video.current;
    if (!el) return;
    if (!chosen && !holding.current && count > 1) return setIndex((at + 1) % count);
    el.currentTime = 0;
    void el.play().catch(() => {});
  };
  const watch = () => {
    setAsked(true);
    setPaused(false);
    rememberVideos(true);
  };
  const hold = { onFocus: () => (holding.current = true), onBlur: () => (holding.current = false), onPointerEnter: () => (holding.current = true), onPointerLeave: () => (holding.current = false) };

  return (
    <section aria-label={t.label} className="mx-[calc(50%-50vw)] -mt-4 md:-mt-6">
      <div
        ref={stage}
        className="relative"
        onTouchStart={(e) => {
          touchX.current = e.touches[0].clientX;
        }}
        onTouchEnd={(e) => {
          const start = touchX.current;
          touchX.current = null;
          if (start === null) return;
          const dx = e.changedTouches[0].clientX - start;
          if (Math.abs(dx) > SWIPE_PX) pick(at + (dx < 0 ? 1 : -1));
        }}
      >
        <div className="muesca muesca-arr muesca-texto vidriera-margen lg:pb-4 lg:pr-8">{intro}</div>

        <div className="ventana vidriera">
          <CoverArt key={game.id} game={game} priority alt="" sizes="100vw" />
          <Link href={`/games/${game.id}`} aria-label={game.title} tabIndex={-1} className="absolute inset-0" />
          {shown && (
            <video
              key={`video-${game.id}`}
              ref={video}
              muted
              autoPlay={running}
              playsInline
              disablePictureInPicture
              preload="auto"
              aria-label={trailer.alt[lang]}
              onEnded={ended}
              onTimeUpdate={(e) => {
                const { currentTime, duration } = e.currentTarget;
                bar.current?.style.setProperty("--visto", String(duration > 0 ? currentTime / duration : 0));
              }}
              className="pointer-events-none absolute inset-0 h-full w-full object-cover"
            >
              <source src={trailer.webm} type="video/webm" />
              <source src={trailer.mp4} type="video/mp4" onError={() => setFailed(game.id)} />
            </video>
          )}
          {shown && (
            <button
              type="button"
              onClick={() => {
                // A quien los había pedido a pesar de su sistema, se le devuelve la calma.
                if (!paused) rememberVideos(false);
                setPaused(!paused);
              }}
              aria-label={paused ? t.resume : t.pause}
              className="btn btn-secondary btn-icon absolute bottom-4 right-4 z-[2] md:right-8"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4 fill-current">
                <path d={paused ? "M7 4l13 8-13 8z" : "M6 4h4v16H6zM14 4h4v16h-4z"} />
              </svg>
            </button>
          )}
          {loaded && calm && trailer && (
            <button type="button" onClick={watch} className="btn btn-secondary btn-lg absolute bottom-4 right-4 z-[2] md:right-8">
              <IconPlay size={18} />
              {t.watch}
            </button>
          )}
        </div>

        <div className="muesca muesca-izq muesca-texto vidriera-margen lg:max-w-[46rem] lg:pr-9 lg:pt-5" {...hold}>
          {/* Al pasar sola no se anuncia: sólo cuando la persona cambia. */}
          <div aria-live={chosen ? "polite" : "off"}>
            <p className="flex flex-wrap items-center gap-x-2.5 text-[0.9375rem] text-muted">
              {t.ours}
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-accent" />
              {game.genres
                .slice(0, 2)
                .map((genre) => genreLabel(genre, lang))
                .join(", ")}
              {needsAgeGate(game) && (
                <span title={dict.chip.adultLabel} aria-label={dict.chip.adultLabel} className="score rounded-full bg-on px-1.5 text-[0.6875rem] leading-[1.35rem] text-on-ink">
                  {dict.chip.adult}
                </span>
              )}
            </p>
            <h2 className="title mt-1.5 text-[2.5rem] md:text-[3.25rem] xl:text-[4rem]">{game.title}</h2>
            <p className="mt-2 max-w-[46ch] text-[1.0625rem] leading-snug text-muted">{game.tagline}</p>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2.5 lg:pb-5">
            <Link href={`/play/${game.id}`} className="btn btn-primary btn-lg min-w-40 max-sm:w-full" aria-label={dict.common.playGame(game.title)}>
              <IconPlay size={18} />
              {dict.common.play}
            </Link>
            {trailer?.sound && <SoundTrailer key={game.id} sound={trailer.sound} title={game.title} onOpen={setResting} className="max-sm:flex-1" />}
            <Link href={`/games/${game.id}`} className="link inline-flex min-h-11 items-center font-semibold max-sm:px-2 sm:ml-2">
              {dict.ux.home.about}
            </Link>
          </div>
        </div>
      </div>

      {count > 1 && (
        <ul className="mx-auto mt-5 grid max-w-[92rem] auto-cols-fr grid-flow-col gap-2 px-4 md:mt-4 md:gap-4 md:px-8">
          {games.map((g, i) => {
            const current = i === at;
            const { title, genres } = localize(g, lang);
            return (
              <li key={g.id} className="min-w-0">
                <button
                  type="button"
                  onClick={() => pick(i)}
                  aria-pressed={current}
                  aria-label={dict.hero.item(i + 1, count, title)}
                  className="group block w-full cursor-pointer rounded-(--radius-screen) text-left"
                >
                  {/* Lo que falta del video de este juego. */}
                  <span className="mb-2 block h-1 overflow-hidden rounded-full bg-hueco">
                    {current && <span ref={bar} key={g.id} className={`block h-full origin-left bg-accent ${calm ? "" : "vidriera-avance"}`} />}
                  </span>
                  <span className="flex items-center gap-3">
                    <span className="ventana block aspect-[4/3] w-full shrink-0 lg:aspect-video lg:w-28">
                      <CoverArt game={g} alt="" sizes="180px" />
                    </span>
                    <span className="min-w-0 max-lg:hidden">
                      <span className={`heading block truncate pt-0.5 text-[1.0625rem] ${current ? "text-text" : "text-muted group-hover:text-text"}`}>{title}</span>
                      <span className="mt-0.5 block truncate text-sm text-faint">{genres[0] && genreLabel(genres[0], lang)}</span>
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
