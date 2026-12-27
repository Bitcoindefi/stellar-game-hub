"use client";

import { useEffect } from "react";
import { useT } from "@/components/i18n/I18nProvider";
import { Link } from "@/components/i18n/Link";
import { dayOf, liveStreak } from "@/lib/daily/days";
import { BADGE_TILES, dailyGame } from "@/lib/daily/game";
import { rememberProfile } from "@/lib/daily/profile-cache";
import { SourceTag } from "./SourceTag";
import { useArcadeQuery, useNow } from "./useDaily";

/** Lo que el contrato sabe del jugador: récord, racha y logros. Apagado el Desafío diario, no aparece. */
export function VerifiedProfile({ address }: { address: string }) {
  const dict = useT();
  const t = dict.daily;
  const now = useNow();
  const { data, error, loading, reload } = useArcadeQuery(`perfil:${address}`, async (arcade, rules) => ({ profile: await arcade.profile(rules, address) }));
  const profile = data?.profile ?? null;
  useEffect(() => rememberProfile(address, profile), [address, profile]);
  if (!dailyGame) return null;
  const format = (n: number) => n.toLocaleString(dict.locale);
  const streak = now === null ? 0 : liveStreak(profile, dayOf(now));

  return (
    <section aria-labelledby="perfil-verificado" className="mt-10">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <h2 id="perfil-verificado" className="heading text-xl">
          {t.profileTitle}
        </h2>
        <SourceTag verified />
      </div>
      <p className="mt-1 text-sm text-muted">{t.profileBody}</p>

      {error ? (
        <div role="alert" className="mt-4">
          <p className="text-sm text-muted">{t.errors[error].body}</p>
          <button type="button" onClick={reload} className="btn btn-secondary btn-sm mt-3">
            {t.retry}
          </button>
        </div>
      ) : loading ? (
        <p role="status" className="mt-4 text-sm text-muted">
          {t.tableLoading}
        </p>
      ) : !profile ? (
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <p className="text-muted">{t.profileEmpty}</p>
          <Link href="/desafio/jugar" className="btn btn-secondary btn-sm">
            {t.playToday}
          </Link>
        </div>
      ) : (
        <>
          <dl className="mt-4 grid grid-cols-3 gap-3 sm:gap-4">
            <Stat label={t.profileBest} value={format(profile.best)} />
            <Stat label={t.streak} value={streak > 0 ? t.streakDays(streak) : t.streakNone} />
            <Stat label={t.profileRuns} value={format(profile.runs)} />
          </dl>
          <h3 className="heading mt-6 text-[0.9375rem]">{t.badges}</h3>
          <ul className="mt-3 flex flex-wrap gap-2">
            {BADGE_TILES.map((tile, bit) => {
              const earned = Boolean(profile.badges & (1 << bit));
              return (
                <li
                  key={tile}
                  className={`score grid h-14 w-14 place-items-center rounded-(--radius-screen) text-sm ${earned ? "bg-[#edc22e] text-[#4b443b]" : "border border-line text-faint"}`}
                >
                  <span className="sr-only">{earned ? t.badgeEarned(format(tile)) : t.badgeMissing(format(tile))}</span>
                  <span aria-hidden="true">{tile}</span>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="panel flex flex-col-reverse justify-end p-4 sm:p-5">
      <dt className="mt-1.5 text-[0.8125rem] text-muted sm:text-sm">{label}</dt>
      <dd className="score text-lg leading-none sm:text-2xl">{value}</dd>
    </div>
  );
}
