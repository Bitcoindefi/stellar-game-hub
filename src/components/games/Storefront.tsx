"use client";

import { DailyBanner } from "@/components/daily/DailyBanner";
import { Tape } from "@/components/daily/Tape";
import { useT } from "@/components/i18n/I18nProvider";
import { Link } from "@/components/i18n/Link";
import { IconCreate } from "@/components/shell/icons";
import { dailyGame } from "@/lib/daily/game";
import { getGame, zkGamingWinners } from "@/lib/games/catalog";
import { heroGames, shelf } from "@/lib/games/shelves";
import type { GameManifest } from "@/lib/games/types";
import { ContinuePlaying } from "./ContinuePlaying";
import { GameShelf } from "./GameCard";
import { HeroCarousel } from "./HeroCarousel";

/** Los de Stellar que se juegan en testnet y se entienden solos, y después el podio de ZK Gaming. */
const onStellar = [getGame("runa"), getGame("katsociety"), ...zkGamingWinners].filter((g): g is GameManifest => g !== undefined).slice(0, 6);

/**
 * La portada, de arriba a abajo: qué es esto, un juego andando con su botón, la
 * partida que se vuelve a jugar sola, lo tuyo, y los estantes por el rato que
 * tenés. Es de cliente entera para que el HTML no lleve los manifiestos dos
 * veces: el navegador ya tiene el catálogo.
 */
export function Storefront({ community }: { /** La fila de juegos subidos por la gente. */ community?: React.ReactNode }) {
  const t = useT().ux.home;
  return (
    <>
      <h1 className={`title ${t.h1Size}`}>{t.h1}</h1>
      <p className="mt-2.5 text-[1.0625rem] leading-snug text-muted max-lg:max-w-[44rem]">{dailyGame ? t.introDaily : t.intro}</p>

      <div className="mt-5 grid gap-x-8 gap-y-12 lg:grid-cols-[minmax(0,1fr)_22.75rem]">
        <HeroCarousel games={heroGames} />
        <DailyBanner />
      </div>

      <ContinuePlaying />

      <GameShelf title={t.quick} games={shelf("quick")} href="/explorar" />
      {community}
      <GameShelf title={t.long} games={shelf("long")} lead extra={<YourGameHere />} />
      <GameShelf title={t.classics} games={shelf("classics")} />
      <GameShelf title={t.stellar} subtitle={t.stellarBody} games={onStellar} href="/web3" compact />

      <HowItWorks />
    </>
  );
}

/** Una ventana sin juego: el lugar del tuyo. */
function YourGameHere() {
  const t = useT().ux.home;
  return (
    <Link href="/recursos" className="group block rounded-(--radius-screen)">
      <span className="ventana grid aspect-video place-items-center bg-[#0f0f0f]">
        <span className="heading flex flex-col items-center gap-2 text-center text-[1.375rem] text-[#b7ace8] group-hover:text-[#fdda24]">
          <IconCreate />
          {t.yours}
        </span>
      </span>
      <span className="heading mt-3 block text-[1.1875rem]">{t.yoursTitle}</span>
      <span className="mt-1 line-clamp-2 text-[0.9375rem] leading-snug text-muted">{t.yoursBody}</span>
    </Link>
  );
}

/** Las tres cosas que hace este hub y no hace otra tienda, cada una con su dibujo. */
function HowItWorks() {
  const t = useT().ux.home;
  const art = [<Fingerprint key="huella" />, <TapeArt key="cinta" />, <BoxArt key="caja" />];
  return (
    <section aria-labelledby="como-funciona" className="mt-20 md:mt-28">
      <h2 id="como-funciona" className="title max-w-[22ch] text-[2.25rem] md:text-[3.25rem]">
        {t.howTitle}
      </h2>
      <ul className="mt-8 grid gap-x-8 gap-y-10 md:grid-cols-3">
        {t.how.map((item, i) => (
          <li key={item.title} className="flex gap-5 md:block">
            <span aria-hidden="true" className="block w-24 shrink-0 md:w-36">
              {art[i]}
            </span>
            <span className="min-w-0">
              <span className="heading block text-[1.375rem] md:mt-5">{item.title}</span>
              <span className="mt-2 block max-w-[42ch] text-muted">{item.body}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Una huella hecha con ranuras. */
export function Fingerprint({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 144 144" className={`block w-full ${className}`} aria-hidden="true">
      <circle cx="72" cy="72" r="72" fill="#0f0f0f" />
      <g fill="none" stroke="#b7ace8" strokeWidth="7.5" strokeLinecap="round">
        <path d="M33 98C27 60 44 31 72 31c27 0 43 24 40 60" />
        <path d="M46 108c-6-34 2-62 26-62 21 0 28 22 26 48-.6 8-2 14-3 19" />
        <path d="M60 116c-7-30-6-55 12-55 14 0 13 18 12 34-.8 11-3 20-5 26" />
        <path d="M72 77c1 18 0 31-2 42" />
      </g>
    </svg>
  );
}

function TapeArt() {
  return (
    <span className="relative block aspect-square overflow-hidden rounded-full bg-[#0f0f0f]">
      <span className="absolute left-1/2 top-0 block h-full origin-top -translate-x-1/2 scale-[0.72] md:scale-100">
        <Tape at={96} reader={72} rows={12} className="h-[200px]" />
      </span>
    </span>
  );
}

/** Un juego adentro de su caja, sin manera de tocar lo de afuera. */
function BoxArt() {
  return (
    <svg viewBox="0 0 144 144" className="block w-full" aria-hidden="true">
      <circle cx="72" cy="72" r="72" fill="#0f0f0f" />
      <rect x="32" y="38" width="80" height="68" rx="10" fill="#b7ace8" />
      <rect x="44" y="50" width="56" height="44" rx="6" fill="#0f0f0f" />
      <path d="M65 61.5c0-2 2-3.200 3.800-2.200l15 8.800c1.700 1 1.700 3.500 0 4.500l-15 8.700c-1.700 1-3.800-.2-3.800-2.200Z" fill="#fdda24" />
    </svg>
  );
}
