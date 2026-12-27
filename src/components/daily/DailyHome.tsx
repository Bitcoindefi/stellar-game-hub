"use client";

import { useEffect, useMemo } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { useT } from "@/components/i18n/I18nProvider";
import { Link } from "@/components/i18n/Link";
import { closesAt, countdown, liveStreak } from "@/lib/daily/days";
import { dailyGame } from "@/lib/daily/game";
import { rememberProfile, useCachedProfile } from "@/lib/daily/profile-cache";
import { BoardView } from "./BoardView";
import { DailyOff } from "./DailyOff";
import { DailyTable } from "./DailyTable";
import { dayBoard } from "./dayBoard";
import { CheckIcon, DashIcon } from "./icons";
import { PendingRuns } from "./PendingRuns";
import { useArcadeQuery, useBoard, useNow } from "./useDaily";

/** La pantalla del Desafío diario: jugar, cómo venís, la tabla y qué se garantiza. */
export function DailyHome() {
  const dict = useT();
  const t = dict.daily;
  const { session } = useAuth();
  const address = session?.address ?? null;
  const now = useNow();

  // Con una cuenta, si nadie abrió el día se abre acá mismo, sin avisar: cuando toca "Jugar" ya está.
  useBoard(address);

  const day = useArcadeQuery("dia", (arcade) => arcade.day());
  const today = day.data;
  const mine = useArcadeQuery(address && today !== null ? `yo:${today}:${address}` : null, async (arcade, rules) => {
    const [profile, run] = await Promise.all([arcade.profile(rules, address as string), arcade.run(rules, today as number, address as string)]);
    return { profile, run };
  });
  useEffect(() => {
    if (address && mine.data) rememberProfile(address, mine.data.profile);
  }, [address, mine.data]);

  const cached = useCachedProfile(address);
  const streak = today === null ? 0 : liveStreak(mine.data?.profile ?? cached, today);
  const best = mine.data?.run?.score ?? null;
  const board = useMemo(() => dayBoard(today ?? 0), [today]);

  if (!dailyGame) {
    return (
      <div className="mt-6">
        <DailyOff />
      </div>
    );
  }

  return (
    <div className="mt-6 grid gap-x-12 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0">
        <section aria-label={t.today} className="panel flex items-center gap-5 p-5 sm:gap-7 sm:p-6">
          <BoardView board={board} className="w-32 shrink-0 max-sm:hidden sm:w-44" />
          <div className="min-w-0 flex-1">
            <dl className="grid grid-cols-3 gap-3">
              <Fact label={t.closesIn} value={now !== null && today !== null ? countdown(closesAt(today) - now) : "--:--:--"} />
              <Fact label={t.streak} value={streak > 0 ? t.streakDays(streak) : t.streakNone} dim={streak === 0} />
              <Fact label={t.bestToday} value={best === null ? t.bestTodayNone : best.toLocaleString(dict.locale)} dim={best === null} />
            </dl>
            <Link href="/desafio/jugar" className="btn btn-primary btn-lg mt-6 max-sm:w-full">
              {t.playToday}
            </Link>
            <p className="mt-3 text-[0.8125rem] text-muted">{t.playHint}</p>
          </div>
        </section>

        <PendingRuns />

        <section aria-labelledby="tabla-del-dia" className="mt-9">
          <h2 id="tabla-del-dia" className="heading text-xl">
            {t.tableTitle}
          </h2>
          <div className="mt-3">
            {day.error ? (
              <div role="alert" className="border-t border-line py-6">
                <p className="font-medium">{t.tableError}</p>
                <p className="mt-1 text-sm text-muted">{t.errors[day.error].body}</p>
                <button type="button" onClick={day.reload} className="btn btn-secondary btn-sm mt-3">
                  {t.retry}
                </button>
              </div>
            ) : (
              <DailyTable today={today} />
            )}
          </div>
        </section>
      </div>

      <HowItWorks />
    </div>
  );
}

function Fact({ label, value, dim }: { label: string; value: string; dim?: boolean }) {
  return (
    <div>
      <dt className="text-[0.8125rem] text-muted">{label}</dt>
      <dd className={`score mt-1 text-lg leading-tight sm:text-xl ${dim ? "text-muted" : ""}`}>{value}</dd>
    </div>
  );
}

/** Qué garantiza y qué no, sin vueltas: es lo primero que pregunta quien ve una tabla "verificada". */
function HowItWorks() {
  const t = useT().daily;
  return (
    <section aria-labelledby="que-garantiza" className="mt-10 lg:mt-0">
      <h2 id="que-garantiza" className="heading text-xl">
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
      <h3 className="heading mt-5 text-[0.9375rem]">{title}</h3>
      <ul className="mt-2 flex flex-col gap-2.5 text-sm text-muted">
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
