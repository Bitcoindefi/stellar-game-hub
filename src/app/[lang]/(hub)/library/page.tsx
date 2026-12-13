"use client";

import { GameCard, GameGrid, GameRows, SectionHeader } from "@/components/games/GameCard";
import { useAuth } from "@/components/auth/AuthProvider";
import { useT } from "@/components/i18n/I18nProvider";
import { Link } from "@/components/i18n/Link";
import { games } from "@/lib/games/catalog";
import { playableWithoutWallet } from "@/lib/games/labels";

/** Lo primero para abrir con la biblioteca vacía: juegos que no piden wallet. */
const starters = games.filter((g) => !g.web3 && playableWithoutWallet(g)).slice(0, 6);
import { usePlayerProgress } from "@/lib/progress";

/** "hoy", "ayer", "hace 3 días": cuándo fue la última partida. */
function when(format: Intl.RelativeTimeFormat, timestamp: number, now: number) {
  const days = Math.round((timestamp - now) / 86_400_000);
  if (days > -31) return format.format(days, "day");
  return format.format(Math.round(days / 30), "month");
}

export default function LibraryPage() {
  const { profileId, session } = useAuth();
  const t = useT();
  const progress = usePlayerProgress(profileId);
  const format = new Intl.RelativeTimeFormat(t.locale, { numeric: "auto" });

  const played = games
    .filter((g) => progress[g.id]?.plays)
    .sort((a, b) => (progress[b.id]?.lastPlayedAt ?? 0) - (progress[a.id]?.lastPlayedAt ?? 0));
  // La fecha de referencia sale del propio progreso: el render queda puro.
  const now = Math.max(0, ...played.map((g) => progress[g.id]!.lastPlayedAt));

  return (
    <div className="mx-auto max-w-[90rem]">
      <h1 className="title text-[2rem]">{t.library.title}</h1>
      <p className="mt-2 text-sm text-muted">{session ? t.library.signedIn : t.library.guest}</p>

      {played.length === 0 ? (
        <>
          <div className="panel mt-6 px-6 py-10 text-center">
            <p className="heading text-lg">{t.library.emptyTitle}</p>
            <p className="mx-auto mt-1.5 max-w-sm text-muted">{t.library.emptyBody}</p>
            <Link href="/explorar" className="btn btn-secondary mt-6">
              {t.library.emptyCta}
            </Link>
          </div>
          <section className="mt-9">
            <SectionHeader title={t.home.noWalletTitle} subtitle={t.home.noWalletSubtitle} href="/explorar?sin-wallet=1" hrefLabel={t.common.viewAll} />
            <GameRows games={starters} columns />
          </section>
        </>
      ) : (
        <>
          <div className="mt-3 sm:hidden">
            <GameRows games={played} detail={(g) => `${t.common.plays(progress[g.id]!.plays)}, ${when(format, progress[g.id]!.lastPlayedAt, now)}`} />
          </div>
          <div className="mt-6 hidden sm:block">
          <GameGrid>
            {played.map((g) => {
              const p = progress[g.id]!;
              return (
                <li key={g.id}>
                  <GameCard
                    game={g}
                    footer={
                      <p className="mt-1.5 truncate text-[0.8125rem] text-muted">
                        {t.common.plays(p.plays)}, {when(format, p.lastPlayedAt, now)}
                        {g.sdk && p.bestScore > 0 && <>, {t.common.record(p.bestScore.toLocaleString(t.locale)).toLowerCase()}</>}
                      </p>
                    }
                  />
                </li>
              );
            })}
          </GameGrid>
          </div>
        </>
      )}
    </div>
  );
}
