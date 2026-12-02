"use client";

import { useAuth } from "@/components/auth/AuthProvider";
import { useT } from "@/components/i18n/I18nProvider";
import { Link } from "@/components/i18n/Link";
import { games } from "@/lib/games/catalog";
import { usePlayerProgress } from "@/lib/progress";
import { CoverArt } from "./CoverArt";
import { RowScroller } from "./RowScroller";

/** Los últimos juegos que abrió este jugador, del más reciente al más viejo. */
export function useRecentGames(limit: number) {
  const { profileId } = useAuth();
  const progress = usePlayerProgress(profileId);
  const recent = games
    .filter((g) => progress[g.id]?.plays)
    .sort((a, b) => (progress[b.id]?.lastPlayedAt ?? 0) - (progress[a.id]?.lastPlayedAt ?? 0))
    .slice(0, limit);
  return { recent, progress };
}

/**
 * "Seguir jugando": un toque y de vuelta al launcher. No aparece hasta que el
 * jugador haya abierto algo.
 */
export function ContinuePlaying() {
  const t = useT();
  const { recent, progress } = useRecentGames(8);
  if (recent.length === 0) return null;

  return (
    <RowScroller title={t.home.continueTitle} href="/library" hrefLabel={t.home.continueLink}>
      {recent.map((g) => {
        const p = progress[g.id]!;
        return (
          <li key={g.id} className="w-[70vw] max-w-72 shrink-0 snap-start sm:w-72">
            <Link href={`/play/${g.id}`} className="group block rounded-(--radius-screen)">
              <span className="relative block aspect-video overflow-hidden rounded-(--radius-screen) bg-surface-2">
                <CoverArt game={g} alt="" />
                <span className="absolute inset-0 grid place-items-center bg-black/0 transition-colors group-hover:bg-black/45">
                  <span
                    aria-hidden="true"
                    className="grid h-11 w-11 place-items-center rounded-full bg-white text-black opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M8 5.5v13a1 1 0 0 0 1.5.86l11-6.5a1 1 0 0 0 0-1.72l-11-6.5A1 1 0 0 0 8 5.5Z" />
                    </svg>
                  </span>
                </span>
              </span>
              <span className="heading mt-2.5 block truncate text-sm">{g.title}</span>
              <span className="mt-0.5 block truncate text-xs text-muted">
                {g.sdk && p.bestScore > 0 ? t.common.record(p.bestScore.toLocaleString(t.locale)) : t.common.plays(p.plays)}
              </span>
              <span className="sr-only">{t.common.playGame(g.title)}</span>
            </Link>
          </li>
        );
      })}
    </RowScroller>
  );
}
