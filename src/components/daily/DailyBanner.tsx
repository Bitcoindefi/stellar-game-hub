"use client";

import { useAuth } from "@/components/auth/AuthProvider";
import { useT } from "@/components/i18n/I18nProvider";
import { Link } from "@/components/i18n/Link";
import { IconPlay } from "@/components/shell/icons";
import { closesAt, countdown, dayOf, liveStreak } from "@/lib/daily/days";
import { dailyGame } from "@/lib/daily/game";
import { useCachedProfile } from "@/lib/daily/profile-cache";
import type { FeaturedRun } from "@/lib/daily/featured";
import { BoardView } from "./BoardView";
import { Tape, useTape } from "./Tape";
import { RunCounter, RunCredit, useFeaturedTape } from "./TapeCaption";
import { useNow } from "./useDaily";

/** A qué altura lee el lector: el medio del tablero, que con una partida del contrato queda más abajo. */
const READER = { sample: 118, featured: 236 };

/**
 * El Desafío diario en la portada: qué es y el botón, y abajo una partida que
 * pasa por el lector. Con el desafío andando es la mejor del contrato, y se
 * puede mirar entera; `featured` la trae el servidor, así la portada no carga
 * el SDK de Stellar. Sin contratos no hay desafío que ofrecer: queda la
 * partida de muestra, contando lo que 2048 ya hace solo.
 */
export function DailyBanner({ featured, className = "" }: { featured: FeaturedRun | null; className?: string }) {
  const dict = useT();
  const t = dict.daily;
  const shown = dailyGame ? featured : null;
  const tape = useFeaturedTape(shown);
  const { ref, run } = useTape<HTMLElement>(tape);

  return (
    <section ref={ref} aria-labelledby="desafio-diario" className={className}>
      <h2 id="desafio-diario" className="heading text-[2rem] lg:text-[2.125rem]">
        {dailyGame ? t.name : dict.ux.tape.offTitle}
      </h2>
      <p className="mt-1.5 text-[1.0625rem] leading-snug">{dailyGame ? dict.ux.tape.pitch : dict.ux.tape.offBody}</p>
      {dailyGame ? (
        <Today />
      ) : (
        <Link href="/play/2048" className="btn btn-primary mt-4">
          {dict.ux.tape.offPlay}
        </Link>
      )}
      <div className="mt-3 flex gap-6">
        <Tape moves={tape.moves} at={run.count} reader={shown ? READER.featured : READER.sample} className="shrink-0" />
        <div className="min-w-0 max-w-[236px] flex-1 pb-1">
          {shown && <RunCredit featured={shown} className="mb-3" />}
          <BoardView board={run.board} />
          <RunCounter featured={shown} run={run} className="mt-2" />
        </div>
      </div>
    </section>
  );
}

function Today() {
  const dict = useT();
  const t = dict.daily;
  const { session } = useAuth();
  const now = useNow();
  const profile = useCachedProfile(session?.address ?? null);
  const today = now === null ? null : dayOf(now);
  const streak = today === null ? 0 : liveStreak(profile, today);
  return (
    <>
      <Link href="/desafio/jugar" className="btn btn-primary btn-lg mt-3.5 max-sm:w-full">
        <IconPlay size={16} />
        {t.playToday}
      </Link>
      <p className="mt-1 flex flex-wrap items-center gap-x-5 text-sm text-muted">
        {session ? (
          <Link href="/desafio" className="link inline-flex min-h-11 items-center text-[0.9375rem] font-semibold text-text">
            {dict.ux.tape.table}
          </Link>
        ) : (
          <Link href="/desafio/jugar?practica" className="link inline-flex min-h-11 items-center text-[0.9375rem] font-semibold text-text">
            {dict.ux.tape.practice}
          </Link>
        )}
        <span>
          {t.closesIn} <span className="score text-text">{today === null || now === null ? "--:--:--" : countdown(closesAt(today) - now)}</span>
        </span>
        {streak > 0 && (
          <span>
            {t.streak}: <span className="score text-text">{t.streakDays(streak)}</span>
          </span>
        )}
      </p>
    </>
  );
}
