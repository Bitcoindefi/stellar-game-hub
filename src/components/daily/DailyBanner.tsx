"use client";

import { useAuth } from "@/components/auth/AuthProvider";
import { useT } from "@/components/i18n/I18nProvider";
import { Link } from "@/components/i18n/Link";
import { closesAt, countdown, dayOf, liveStreak } from "@/lib/daily/days";
import { dailyGame } from "@/lib/daily/game";
import { useCachedProfile } from "@/lib/daily/profile-cache";
import { BoardView } from "./BoardView";
import { dayBoard } from "./dayBoard";
import { useNow } from "./useDaily";

/**
 * El Desafío diario en Descubrir. Sin contratos desplegados no aparece. No lee
 * la red: la racha es la última que se vio, así la portada no carga el SDK.
 */
export function DailyBanner() {
  const t = useT().daily;
  const { session } = useAuth();
  const now = useNow();
  const profile = useCachedProfile(session?.address ?? null);
  if (!dailyGame) return null;
  const today = now === null ? null : dayOf(now);
  const streak = today === null ? 0 : liveStreak(profile, today);

  return (
    <section aria-labelledby="desafio-diario" className="panel mb-4 flex items-center gap-4 p-4 sm:gap-6 sm:p-5">
      <BoardView board={dayBoard(today ?? 0)} className="w-20 shrink-0 self-start sm:w-28 sm:self-center" />
      <div className="min-w-0 flex-1">
        <h2 id="desafio-diario" className="heading text-lg sm:text-xl">
          {t.name}
        </h2>
        <p className="mt-1 max-w-[56ch] text-sm text-muted">{t.bannerBody}</p>
        <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[0.8125rem] text-muted">
          <span>
            {t.closesIn} <span className="score text-text">{today === null || now === null ? "--:--:--" : countdown(closesAt(today) - now)}</span>
          </span>
          {streak > 0 && (
            <span>
              {t.streak}: <span className="score text-text">{t.streakDays(streak)}</span>
            </span>
          )}
        </p>
        <Actions className="mt-3 flex gap-2 md:hidden" />
      </div>
      <Actions className="hidden shrink-0 flex-col gap-2 md:flex" />
    </section>
  );
}

function Actions({ className }: { className: string }) {
  const t = useT().daily;
  return (
    <div className={className}>
      <Link href="/desafio/jugar" className="btn btn-primary">
        {t.playToday}
      </Link>
      <Link href="/desafio" className="btn btn-secondary">
        {t.seeTable}
      </Link>
    </div>
  );
}
