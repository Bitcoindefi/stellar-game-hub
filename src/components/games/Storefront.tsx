"use client";

import { DailyBanner } from "@/components/daily/DailyBanner";
import { TapeStrip } from "@/components/daily/Tape";
import { useT } from "@/components/i18n/I18nProvider";
import { Link } from "@/components/i18n/Link";
import { Fingerprint } from "@/components/shell/Fingerprint";
import { CREATE_HREF, PUBLISH_HREF } from "@/components/shell/nav";
import { dailyGame } from "@/lib/daily/game";
import type { FeaturedRun } from "@/lib/daily/featured";
import { SAMPLE_RUN } from "@/lib/daily/sample";
import { games, getGame, zkGamingWinners } from "@/lib/games/catalog";
import { heroGames, shelf } from "@/lib/games/shelves";
import type { GameManifest } from "@/lib/games/types";
import { STUDIO_ON } from "@/lib/stellar/studio";
import { ContinuePlaying } from "./ContinuePlaying";
import { GameShelf } from "./GameCard";
import { Showcase } from "./Showcase";
import { YourGameHere } from "./YourGameHere";

/** Los dos nuestros, que se juegan en testnet y van en grande, y después el podio de ZK Gaming. */
const onStellar = [getGame("runa"), getGame("katsociety"), ...zkGamingWinners].filter((g): g is GameManifest => g !== undefined).slice(0, 6);

/**
 * La portada, de arriba a abajo: los juegos de la casa con sus videos, lo tuyo,
 * los de dos minutos al lado del desafío del día, y los demás estantes por el
 * rato que tenés. Es de cliente entera para que el HTML no lleve los manifiestos dos
 * veces: el navegador ya tiene el catálogo.
 */
export function Storefront({
  featured,
  community,
  jams,
}: {
  /** La partida verificada que se ve andando (ver lib/daily/featured.ts). */
  featured: FeaturedRun | null;
  /** La fila de juegos subidos por la gente. */
  community?: React.ReactNode;
  /** Los eventos con la fecha más cerca. */
  jams?: React.ReactNode;
}) {
  const t = useT().ux.home;
  return (
    <>
      <Showcase
        games={heroGames}
        intro={
          <div className="max-lg:pb-4 lg:flex lg:items-baseline lg:gap-5">
            <h1 className="title text-[2rem] md:text-[2.5rem] lg:whitespace-nowrap">{t.h1}</h1>
            <p className="text-[0.9375rem] leading-snug text-muted max-lg:mt-1">{t.intro}</p>
          </div>
        }
      />

      <ContinuePlaying />

      <div className="mt-16 grid gap-x-12 gap-y-16 md:mt-20 lg:grid-cols-[minmax(0,1fr)_22.75rem]">
        <GameShelf title={t.quick} games={shelf("quick")} beside extra={<AllGames />} />
        <DailyBanner featured={featured} />
      </div>

      <GameShelf title={t.stellar} subtitle={t.stellarBody} games={onStellar} href="/web3" compact lead="pair" />
      {community}
      {/* Con la fila de la comunidad, el lugar para el tuyo está ahí. */}
      <GameShelf title={t.long} games={STUDIO_ON ? [...shelf("long"), getGame("human-vs-bots")!] : shelf("long")} lead="one" extra={STUDIO_ON ? undefined : <YourGameHere />} />
      <GameShelf title={t.classics} games={shelf("classics")} />
      {jams}

      <WholeGame />
      <TwoDoors />
    </>
  );
}

/** La última ventana del primer estante: cuántos hay, y la puerta al catálogo. */
function AllGames() {
  const t = useT().ux.home;
  return (
    <Link href="/explorar" className="group block rounded-(--radius-screen)">
      <span className="ventana grid aspect-video place-items-center bg-hueco">
        <span className="cifra text-[4.5rem] text-text group-hover:text-accent">{games.length}</span>
      </span>
      <span className="heading mt-3 block text-[1.1875rem]">{t.all.title}</span>
      <span className="mt-1 line-clamp-2 text-[0.9375rem] leading-snug text-muted">{t.all.body}</span>
    </Link>
  );
}

/**
 * Una partida entera, a lo ancho de la página: las 200 jugadas de la de
 * muestra, una por agujero. No es un adorno: es todo lo que el contrato
 * necesita para volver a jugarla. En el celular va cortada en cuatro tiras.
 */
function WholeGame() {
  const dict = useT();
  const t = dict.ux.home.tape;
  return (
    <section aria-labelledby="partida-entera" className="mt-20 md:mt-28">
      <h2 id="partida-entera" className="title text-[2.5rem] md:text-[4rem]">
        {t.title}
      </h2>
      <div className="mx-[calc(50%-50vw)] mt-6 md:mt-8">
        <TapeStrip from={0} to={SAMPLE_RUN.count} className="max-md:hidden" />
        <div className="flex flex-col gap-2 md:hidden">
          {[0, 50, 100, 150].map((from) => (
            <TapeStrip key={from} from={from} to={from + 50} />
          ))}
        </div>
      </div>
      <dl className="mt-6 grid gap-x-10 gap-y-7 md:grid-cols-3">
        {[
          { value: SAMPLE_RUN.count, ...t.moves },
          { value: SAMPLE_RUN.count / 4, ...t.bytes },
          { value: SAMPLE_RUN.score, ...t.score, body: dailyGame ? t.score.body : t.score.bodyOff },
        ].map((item) => (
          <div key={item.unit} className="flex flex-col-reverse justify-end">
            <dd className="mt-1.5 max-w-[40ch] text-muted">{item.body}</dd>
            <dt className="flex items-baseline gap-2.5">
              <span className="cifra text-[2.75rem] md:text-[3.5rem]">{item.value.toLocaleString(dict.locale)}</span>
              <span className="heading text-xl">{item.unit}</span>
            </dt>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** Lo que cada uno puede hacer acá: entrar con el dedo y poner su juego. */
function TwoDoors() {
  const t = useT().ux.home;
  return (
    <div className="mt-20 grid gap-x-8 gap-y-14 md:mt-28 lg:grid-cols-2">
      <section aria-labelledby="entrar" className="flex items-center gap-6 md:gap-9">
        <Fingerprint className="max-w-28 shrink-0 md:max-w-56" />
        <div className="min-w-0">
          <h2 id="entrar" className="title text-[2rem] md:text-[2.5rem]">
            {t.key.title}
          </h2>
          <p className="mt-2.5 max-w-[42ch] text-muted">{t.key.body}</p>
          <Link href="/profile" className="btn btn-secondary mt-5">
            {t.key.link}
          </Link>
        </div>
      </section>
      <section aria-labelledby="tu-juego" className="flex items-center gap-6 md:gap-9">
        <BoxArt />
        <div className="min-w-0">
          <h2 id="tu-juego" className="title text-[2rem] md:text-[2.5rem]">
            {t.box.title}
          </h2>
          <p className="mt-2.5 max-w-[42ch] text-muted">{t.box.body}</p>
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
            <Link href={PUBLISH_HREF} className="btn btn-secondary">
              {t.box.link}
            </Link>
            <Link href={CREATE_HREF} className="link">
              {t.box.agent}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

/** Un juego adentro de su caja, sin manera de tocar lo de afuera. */
function BoxArt() {
  return (
    <svg viewBox="0 0 144 144" className="block w-full max-w-28 shrink-0 md:max-w-56" aria-hidden="true">
      <circle cx="72" cy="72" r="72" fill="var(--on)" />
      <rect x="32" y="38" width="80" height="68" rx="10" fill="var(--bg)" />
      <rect x="44" y="50" width="56" height="44" rx="6" fill="var(--canto)" />
      <path d="M65 61.5c0-2 2-3.2 3.8-2.2l15 8.8c1.7 1 1.7 3.5 0 4.5l-15 8.7c-1.7 1-3.8-.2-3.8-2.2Z" fill="#fdda24" />
    </svg>
  );
}
