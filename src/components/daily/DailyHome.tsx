"use client";

import { useEffect, type ReactNode } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { useT } from "@/components/i18n/I18nProvider";
import { Link } from "@/components/i18n/Link";
import { closesAt, countdown, liveStreak } from "@/lib/daily/days";
import { dailyGame, dailyPlayHref } from "@/lib/daily/game";
import { rememberProfile, useCachedProfile } from "@/lib/daily/profile-cache";
import type { FeaturedRun } from "@/lib/daily/featured";
import { SAMPLE_LIGHTS } from "@/lib/daily/sample";
import { BoardView } from "./BoardView";
import { useDailyGame } from "./DailyGame";
import { DailyOff } from "./DailyOff";
import { DailyTable } from "./DailyTable";
import { CheckIcon, DashIcon } from "./icons";
import { LightsRun } from "./LightsView";
import { PendingRuns } from "./PendingRuns";
import { Tape, useTape } from "./Tape";
import { RunCounter, RunCredit, useFeaturedTape } from "./TapeCaption";
import { useArcadeQuery, useBoard, useNow } from "./useDaily";

/** A qué altura lee el lector: el medio del tablero que tiene al lado. */
const READER = 140;

/** La pantalla del Desafío diario: jugar, cómo venís, la tabla y qué se garantiza. */
export function DailyHome({ featured }: { /** La partida que se muestra andando (ver featured.ts). */ featured: FeaturedRun | null }) {
  const dict = useT();
  const t = dict.daily;
  const game = useDailyGame();
  const { session } = useAuth();
  const address = session?.address ?? null;
  const now = useNow();

  // El perfil que recuerda el dispositivo es el del juego principal: es el que muestra la portada.
  const main = game !== null && game.id === dailyGame?.id;

  // Con una cuenta, si nadie abrió el día se abre acá mismo, sin avisar: cuando toca "Jugar" ya está.
  useBoard(address);

  const day = useArcadeQuery("dia", (arcade) => arcade.day());
  const today = day.data;
  const mine = useArcadeQuery(address && today !== null ? `yo:${today}:${address}` : null, async (arcade, rules) => {
    const [profile, run] = await Promise.all([arcade.profile(rules, address as string), arcade.run(rules, today as number, address as string)]);
    return { profile, run };
  });
  useEffect(() => {
    if (main && address && mine.data) rememberProfile(address, mine.data.profile);
  }, [main, address, mine.data]);

  const cached = useCachedProfile(main ? address : null);
  const streak = today === null ? 0 : liveStreak(mine.data?.profile ?? cached, today);
  const best = mine.data?.run?.score ?? null;

  if (!game) {
    return (
      <div className="mt-6">
        <DailyOff />
      </div>
    );
  }

  const Hero = game.id === "apagon" ? LightsHero : TapeHero;
  return (
    <div className="mt-7 grid gap-x-14 gap-y-12 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="min-w-0">
        <Hero featured={featured}>
          <dl className="flex flex-wrap gap-x-9 gap-y-4 xl:flex-col xl:gap-y-3">
            <Fact label={t.closesIn} value={now !== null && today !== null ? countdown(closesAt(today) - now) : "--:--:--"} big />
            {address && (
              <div className="flex gap-x-9">
                <Fact label={t.streak} value={streak > 0 ? t.streakDays(streak) : t.streakNone} dim={streak === 0} />
                <Fact label={t.bestToday} value={best === null ? t.bestTodayNone : best.toLocaleString(dict.locale)} dim={best === null} />
              </div>
            )}
          </dl>
          <Link href={dailyPlayHref(game.id)} className="btn btn-primary btn-lg mt-5 max-sm:w-full">
            {t.playToday}
          </Link>
          {!address && (
            <Link href={`${dailyPlayHref(game.id)}?practica`} className="link mt-1 flex min-h-11 w-fit items-center font-semibold">
              {dict.ux.tape.practice}
            </Link>
          )}
          <p className={`max-w-[34ch] text-sm text-muted ${address ? "mt-3" : "mt-1"}`}>{t.playHint}</p>
        </Hero>

        <PendingRuns />

        <section aria-labelledby="tabla-del-dia" className="mt-12">
          {day.error ? (
            <div role="alert">
              <h2 id="tabla-del-dia" className="heading text-[1.5rem]">
                {t.tableToday}
              </h2>
              <p className="mt-3 font-semibold">{t.tableError}</p>
              <p className="mt-1 text-sm text-muted">{t.errors[day.error].body}</p>
              <button type="button" onClick={day.reload} className="btn btn-secondary btn-sm mt-3">
                {t.retry}
              </button>
            </div>
          ) : (
            <DailyTable today={today} titleId="tabla-del-dia" />
          )}
        </section>
      </div>

      <HowItWorks />
    </div>
  );
}

type HeroProps = { featured: FeaturedRun | null; /** Lo de hoy: cuánto falta, cómo venís y el botón. */ children: ReactNode };

/** 2048: la partida pasa por la cinta y el tablero hace lo que dice. */
function TapeHero({ featured, children }: HeroProps) {
  const t = useT().daily;
  const tape = useFeaturedTape(featured);
  const { ref, run } = useTape<HTMLElement>(tape);
  return (
    <section ref={ref} aria-label={t.today} className="flex gap-6 sm:gap-8">
      <Tape moves={tape.moves} at={run.count} reader={READER} className="shrink-0 max-sm:-ml-1" />
      <div className="flex min-w-0 flex-1 flex-col gap-x-8 gap-y-5 py-1 xl:flex-row">
        <div className="w-full max-w-[272px] shrink-0">
          <BoardView board={run.board} />
          <RunCounter featured={featured} run={run} className="mt-2" />
          {featured && <RunCredit featured={featured} className="mt-1.5" />}
        </div>
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </section>
  );
}

/** Apagón: la partida apaga el edificio, toque por toque. */
function LightsHero({ featured, children }: HeroProps) {
  const t = useT().daily;
  const run = featured ?? SAMPLE_LIGHTS;
  return (
    <section aria-label={t.today} className="flex gap-5 sm:gap-10">
      <div className="w-[38%] max-w-[300px] shrink-0 sm:w-full">
        <LightsRun
          loop
          seed={run.seed}
          moves={run.moves}
          count={run.count}
          caption={(done) => (
            <p aria-hidden="true" className="score mt-2 text-[0.8125rem] text-muted">
              {featured ? t.apagon.press(done, run.count) : t.apagon.sample(done, run.count)}
            </p>
          )}
        />
        {featured && <RunCredit featured={featured} className="mt-1.5" />}
      </div>
      <div className="min-w-0 flex-1 py-1">{children}</div>
    </section>
  );
}

function Fact({ label, value, dim, big }: { label: string; value: string; dim?: boolean; big?: boolean }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className={`cifra mt-1 ${big ? "text-[2.5rem]" : "text-[1.375rem]"} ${dim ? "text-muted" : ""}`}>{value}</dd>
    </div>
  );
}

/** Qué garantiza y qué no, sin vueltas: es lo primero que pregunta quien ve una tabla "verificada". */
function HowItWorks() {
  const t = useT().daily;
  return (
    <section aria-labelledby="que-garantiza" className="panel self-start p-6">
      <h2 id="que-garantiza" className="heading text-[1.5rem]">
        {t.howTitle}
      </h2>
      <Points title={t.howYesTitle} items={t.howYes} yes />
      <Points title={t.howNoTitle} items={t.howNo} />
      <p className="mt-5 text-sm text-muted">{t.howPrizes}</p>
      <p className="mt-3 text-sm">
        <a href="https://github.com/Bitcoindefi/stellar-game-hub/blob/main/docs/verified-runs.md" target="_blank" rel="noreferrer" className="link">
          {t.howLink}
        </a>
      </p>
    </section>
  );
}

function Points({ title, items, yes }: { title: string; items: string[]; yes?: boolean }) {
  return (
    <>
      <h3 className="heading mt-6 text-lg">{title}</h3>
      <ul className="mt-2 flex flex-col gap-2.5 text-[0.9375rem] leading-snug text-muted">
        {items.map((item) => (
          <li key={item} className="flex gap-2.5">
            <span className={`mt-0.5 ${yes ? "text-ok" : "text-faint"}`}>{yes ? <CheckIcon /> : <DashIcon />}</span>
            {item}
          </li>
        ))}
      </ul>
    </>
  );
}
