"use client";

import Link from "next/link";
import { useAuth } from "@/components/auth/AuthProvider";
import { games } from "@/lib/games/catalog";
import { usePlayerProgress } from "@/lib/progress";
import { CoverArt } from "./CoverArt";
import { RowScroller } from "./RowScroller";

/**
 * "Seguir jugando": los últimos juegos que abrió este jugador, con un toque
 * directo al launcher. No aparece hasta que haya jugado algo.
 */
export function ContinuePlaying() {
  const { profileId } = useAuth();
  const progress = usePlayerProgress(profileId);

  const recent = games
    .filter((g) => progress[g.id]?.plays)
    .sort((a, b) => (progress[b.id]?.lastPlayedAt ?? 0) - (progress[a.id]?.lastPlayedAt ?? 0))
    .slice(0, 8);

  if (recent.length === 0) return null;

  return (
    <section className="mt-10">
      <div className="mb-4 flex items-end justify-between gap-4">
        <h2 className="heading text-2xl">Seguir jugando</h2>
        <Link href="/library" className="shrink-0 text-sm font-semibold text-muted underline decoration-line underline-offset-4 hover:text-text">
          Tu biblioteca
        </Link>
      </div>
      <RowScroller label="Seguir jugando">
        {recent.map((g) => {
          const p = progress[g.id]!;
          return (
            <li key={g.id} className="w-[78vw] max-w-80 shrink-0 snap-start sm:w-80">
              <Link
                href={`/play/${g.id}`}
                className="group flex items-center gap-3 rounded-(--radius-panel) bg-surface p-2.5 pr-4 ring-1 ring-line hover:bg-surface-2"
              >
                <span className="h-16 w-24 shrink-0 overflow-hidden rounded-(--radius-screen)">
                  <CoverArt game={g} alt="" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="heading block truncate text-base">{g.title}</span>
                  <span className="block truncate text-[0.8125rem] text-muted">
                    {g.sdk && p.bestScore > 0 ? `Récord ${p.bestScore}` : `${p.plays} ${p.plays === 1 ? "partida" : "partidas"}`}
                  </span>
                </span>
                <span
                  aria-hidden="true"
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent text-accent-ink transition-transform group-hover:scale-105"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M8 5.5v13a1 1 0 0 0 1.5.86l11-6.5a1 1 0 0 0 0-1.72l-11-6.5A1 1 0 0 0 8 5.5Z" />
                  </svg>
                </span>
                <span className="sr-only">Jugar {g.title}</span>
              </Link>
            </li>
          );
        })}
      </RowScroller>
    </section>
  );
}
