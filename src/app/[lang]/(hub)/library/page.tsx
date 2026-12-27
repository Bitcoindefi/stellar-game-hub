"use client";

import { GameCard, GameGrid, GameRows, GameShelf } from "@/components/games/GameCard";
import { useAuth } from "@/components/auth/AuthProvider";
import { useT } from "@/components/i18n/I18nProvider";
import { games } from "@/lib/games/catalog";
import { shelf } from "@/lib/games/shelves";
import { usePlayerProgress } from "@/lib/progress";

/** Lo primero para abrir con la biblioteca vacía: los que se entienden en diez segundos. */
const starters = shelf("quick");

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
    <div>
      <h1 className="title text-[2.75rem] md:text-[4rem]">{t.library.title}</h1>
      <p className="mt-2.5 text-[1.0625rem] text-muted">{session ? t.library.signedIn : t.library.guest}</p>

      {played.length === 0 ? (
        <>
          <div className="mt-6 flex flex-wrap items-center gap-x-10 gap-y-6 md:mt-8">
            {/* Tres lugares vacíos: lo que se abre queda acá. */}
            <span aria-hidden="true" className="flex shrink-0 gap-2.5">
              {[0, 1, 2].map((i) => (
                <span key={i} className="h-20 w-28 rounded-(--radius-screen) bg-hueco shadow-[inset_0_4px_0_var(--canto)] max-sm:h-16 max-sm:w-[5.5rem]" />
              ))}
            </span>
            <div>
              <p className="heading text-[1.625rem]">{t.ux.empty.libraryTitle}</p>
              <p className="mt-1.5 max-w-[46ch] text-muted">{t.ux.empty.libraryBody}</p>
            </div>
          </div>
          <GameShelf title={t.home.startTitle} subtitle={t.home.startSubtitle} games={starters} href="/explorar" />
        </>
      ) : (
        <>
          <div className="mt-3 sm:hidden">
            <GameRows games={played} detail={(g) => `${t.common.plays(progress[g.id]!.plays)}, ${when(format, progress[g.id]!.lastPlayedAt, now)}`} />
          </div>
          <div className="mt-8 hidden sm:block">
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
