"use client";

import { useAuth } from "@/components/auth/AuthProvider";
import { useT } from "@/components/i18n/I18nProvider";
import { Link } from "@/components/i18n/Link";
import { closesAt, countdown, dayOf, liveStreak } from "@/lib/daily/days";
import { dailyGame } from "@/lib/daily/game";
import { useCachedProfile } from "@/lib/daily/profile-cache";
import { SAMPLE_RUN } from "@/lib/daily/sample";
import { BoardView } from "./BoardView";
import { Tape, useSampleRun } from "./Tape";
import { useNow } from "./useDaily";

/** A qué altura lee el lector: el medio del tablero que tiene al lado. */
const READER = 118;

/**
 * El Desafío diario en la portada: una partida que pasa por el lector, y al
 * lado qué es, cuánto falta y el botón. Sin contratos desplegados no hay
 * desafío que ofrecer: queda la misma cinta, contando lo que 2048 ya hace solo.
 * No lee la red: la racha es la última que se vio, así la portada no carga el
 * SDK de Stellar.
 */
export function DailyBanner({ className = "" }: { className?: string }) {
  const dict = useT();
  const t = dict.daily;
  const { ref, run } = useSampleRun<HTMLElement>();

  return (
    <section ref={ref} aria-labelledby="desafio-diario" className={`flex gap-6 ${className}`}>
      <Tape at={run.count} reader={READER} className="shrink-0" />
      <div className="flex min-w-0 max-w-sm flex-1 flex-col">
        <BoardView board={run.board} className="max-w-[236px]" />
        <p aria-hidden="true" className="mt-2 flex max-w-[236px] items-baseline justify-between gap-2 text-[0.8125rem] text-muted">
          <span className="score">{dict.ux.tape.sample(run.count, SAMPLE_RUN.count)}</span>
          <span className="cifra text-lg text-text">{run.score.toLocaleString(dict.locale)}</span>
        </p>
        <h2 id="desafio-diario" className="heading mt-4 text-[1.625rem]">
          {dailyGame ? t.name : dict.ux.tape.offTitle}
        </h2>
        <p className="mt-1.5 text-[0.9375rem] leading-snug text-muted">{dailyGame ? t.bannerBody : dict.ux.tape.offBody}</p>
        {dailyGame ? (
          <Today />
        ) : (
          <Link href="/play/2048" className="btn btn-primary mt-4 self-start">
            {dict.ux.tape.offPlay}
          </Link>
        )}
      </div>
    </section>
  );
}

function Today() {
  const t = useT().daily;
  const { session } = useAuth();
  const now = useNow();
  const profile = useCachedProfile(session?.address ?? null);
  const today = now === null ? null : dayOf(now);
  const streak = today === null ? 0 : liveStreak(profile, today);
  return (
    <>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Link href="/desafio/jugar" className="btn btn-primary">
          {t.playToday}
        </Link>
        <Link href="/desafio" className="link inline-flex min-h-11 items-center text-[0.9375rem] font-semibold">
          {t.seeTable}
        </Link>
      </div>
      <p className="mt-2 flex flex-wrap gap-x-5 text-sm text-muted">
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
