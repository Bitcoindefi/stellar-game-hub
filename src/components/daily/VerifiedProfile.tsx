"use client";

import { useEffect } from "react";
import { useT } from "@/components/i18n/I18nProvider";
import { Link } from "@/components/i18n/Link";
import { badgesOf } from "@/lib/daily/badges";
import { dayOf, liveStreak } from "@/lib/daily/days";
import { dailyGame, dailyGames, dailyPlayHref } from "@/lib/daily/game";
import { rememberProfile } from "@/lib/daily/profile-cache";
import type { GameManifest } from "@/lib/games/types";
import { FAKE_ARCADE } from "@/lib/stellar/arcade";
import { DailyGame } from "./DailyGame";
import { useArcadeQuery, useNow } from "./useDaily";

/** Lo que el contrato sabe del jugador en cada juego: récord, racha y logros. Apagado el Desafío diario, no aparece. */
export function VerifiedProfile({ address }: { address: string }) {
  const t = useT().daily;
  if (!dailyGame) return null;
  return (
    <section aria-labelledby="perfil-verificado" className="mt-10">
      <h2 id="perfil-verificado" className="heading text-[1.625rem]">
        {FAKE_ARCADE ? t.simProfileTitle : t.profileTitle}
      </h2>
      <p className="mt-1 text-sm text-muted">{FAKE_ARCADE ? t.simProfileBody : t.profileBody}</p>
      {dailyGames.map((game) => (
        <DailyGame key={game.id} id={game.id}>
          {dailyGames.length > 1 && <h3 className="heading mt-7 text-lg">{game.title}</h3>}
          <GameProfile game={game} address={address} />
        </DailyGame>
      ))}
    </section>
  );
}

function GameProfile({ game, address }: { game: GameManifest; address: string }) {
  const dict = useT();
  const t = dict.daily;
  const now = useNow();
  const { data, error, loading, reload } = useArcadeQuery(`perfil:${address}`, async (arcade, rules) => ({ profile: await arcade.profile(rules, address) }));
  const profile = data?.profile ?? null;
  // La portada muestra la racha del juego principal: es la única que se recuerda.
  const main = game.id === dailyGame?.id;
  useEffect(() => {
    if (main) rememberProfile(address, profile);
  }, [main, address, profile]);
  const format = (n: number) => n.toLocaleString(dict.locale);
  const streak = now === null ? 0 : liveStreak(profile, dayOf(now));

  if (error) {
    return (
      <div role="alert" className="mt-4">
        <p className="text-sm text-muted">{t.errors[error].body}</p>
        <button type="button" onClick={reload} className="btn btn-secondary btn-sm mt-3">
          {t.retry}
        </button>
      </div>
    );
  }
  if (loading) {
    return (
      <p role="status" className="mt-4 text-sm text-muted">
        {t.tableLoading}
      </p>
    );
  }
  if (!profile) {
    return (
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <p className="text-muted">{t.profileEmpty}</p>
        <Link href={dailyPlayHref(game.id)} className="btn btn-secondary btn-sm">
          {t.playToday}
        </Link>
      </div>
    );
  }
  return (
    <>
      <dl className="mt-4 grid grid-cols-3 gap-3 sm:gap-4">
        <Stat label={t.profileBest} value={format(profile.best)} />
        <Stat label={t.streak} value={streak > 0 ? t.streakDays(streak) : t.streakNone} />
        <Stat label={t.profileRuns} value={format(profile.runs)} />
      </dl>
      <h4 className="heading mt-5 text-base">{t.badges}</h4>
      <ul className="mt-3 flex flex-wrap gap-2">
        {badgesOf(game.id, dict).map((badge, bit) => {
          const earned = Boolean(profile.badges & (1 << bit));
          return (
            <li
              key={badge.label}
              className={`cifra grid h-16 w-16 place-items-center rounded-(--radius-control) text-base ${earned ? "bg-accent text-accent-ink" : "bg-hueco text-muted shadow-[inset_0_3px_0_var(--canto)]"}`}
            >
              <span className="sr-only">{earned ? badge.earned : badge.missing}</span>
              <span aria-hidden="true">{badge.label}</span>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="panel p-4 sm:p-5">
      <dt className="text-[0.8125rem] text-muted sm:text-sm">{label}</dt>
      <dd className="cifra mt-2 text-lg sm:text-[1.75rem]">{value}</dd>
    </div>
  );
}
