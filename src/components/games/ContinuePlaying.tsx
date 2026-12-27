"use client";

import { useAuth } from "@/components/auth/AuthProvider";
import { useLang, useT } from "@/components/i18n/I18nProvider";
import { Link } from "@/components/i18n/Link";
import { games } from "@/lib/games/catalog";
import { localize } from "@/lib/games/i18n";
import { usePlayerProgress } from "@/lib/progress";
import { useRemovedGames } from "@/lib/takedowns/client";
import { CoverArt } from "./CoverArt";
import { SectionHeader } from "./GameCard";

/** Los últimos juegos que abrió este jugador, del más reciente al más viejo. */
export function useRecentGames(limit: number) {
  const { profileId } = useAuth();
  const progress = usePlayerProgress(profileId);
  const removed = useRemovedGames();
  const recent = games
    .filter((g) => progress[g.id]?.plays && !removed.has(g.id))
    .sort((a, b) => (progress[b.id]?.lastPlayedAt ?? 0) - (progress[a.id]?.lastPlayedAt ?? 0))
    .slice(0, limit);
  return { recent, progress };
}

/**
 * "Seguir jugando": lo último que abrió, a un toque. Cada pieza lleva derecho
 * al juego, no a su página: ya sabe cuál es. No aparece hasta que haya abierto
 * algo.
 */
export function ContinuePlaying() {
  const t = useT();
  const lang = useLang();
  const { recent, progress } = useRecentGames(4);
  if (recent.length === 0) return null;

  return (
    <section className="mt-12 md:mt-16">
      <SectionHeader title={t.home.continueTitle} href="/library" hrefLabel={t.home.continueLink} />
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {recent.map((game) => {
          const g = localize(game, lang);
          const p = progress[g.id]!;
          return (
            <li key={g.id}>
              <Link href={`/play/${g.id}`} aria-label={t.common.playGame(g.title)} className="panel flex items-center gap-3.5 p-2.5 pr-4 hover:bg-surface-2">
                <span className="ventana block h-16 w-24 shrink-0">
                  <CoverArt game={g} shape="tall" alt="" />
                </span>
                <span className="min-w-0">
                  <span className="heading block truncate pt-0.5 text-[1.0625rem]">{g.title}</span>
                  <span className="score mt-0.5 block truncate text-sm text-muted">
                    {g.sdk && p.bestScore > 0 ? t.common.record(p.bestScore.toLocaleString(t.locale)) : t.common.plays(p.plays)}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
