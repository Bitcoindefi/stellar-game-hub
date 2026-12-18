"use client";

import { useAuth } from "@/components/auth/AuthProvider";
import { useT } from "@/components/i18n/I18nProvider";
import { games } from "@/lib/games/catalog";
import { usePlayerProgress } from "@/lib/progress";
import { useRemovedGames } from "@/lib/takedowns/client";
import { GameRows, SectionHeader } from "./GameCard";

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
 * "Seguir jugando": lo último que abrió, con el botón de jugar a un toque. No
 * aparece hasta que el jugador haya abierto algo.
 */
export function ContinuePlaying() {
  const t = useT();
  const { recent, progress } = useRecentGames(6);
  if (recent.length === 0) return null;

  return (
    <section className="mt-9">
      <SectionHeader title={t.home.continueTitle} href="/library" hrefLabel={t.home.continueLink} />
      <GameRows
        games={recent}
        columns
        detail={(g) => {
          const p = progress[g.id]!;
          return g.sdk && p.bestScore > 0 ? t.common.record(p.bestScore.toLocaleString(t.locale)) : t.common.plays(p.plays);
        }}
      />
    </section>
  );
}
