"use client";

import type { GameManifest } from "@/lib/games/types";
import { useAuth } from "@/components/auth/AuthProvider";
import { useT } from "@/components/i18n/I18nProvider";
import { usePlayerProgress } from "@/lib/progress";

/** Lo que este jugador lleva hecho en un juego: partidas, récord y logros. */
export function GameProgressPanel({ game, mode }: { game: GameManifest; mode: "stats" | "achievements" }) {
  const { profileId } = useAuth();
  const t = useT();
  const p = usePlayerProgress(profileId)[game.id];

  if (mode === "stats") {
    // Sin partidas no hay nada que contar: la ficha no muestra ceros.
    if (!p?.plays) return null;
    return (
      <dl className="mt-5 grid grid-cols-3 gap-3 rounded-(--radius-screen) bg-surface p-4">
        <Stat label={t.game.statPlays(p.plays)} value={p.plays.toLocaleString(t.locale)} />
        {game.sdk && <Stat label={t.game.statRecord} value={p.bestScore.toLocaleString(t.locale)} />}
        {game.achievements.length > 0 && (
          <Stat label={t.game.statAchievements} value={`${Object.keys(p.achievements).length}/${game.achievements.length}`} />
        )}
      </dl>
    );
  }

  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {game.achievements.map((a) => {
        const at = p?.achievements[a.id];
        return (
          <li key={a.id} className="flex items-start gap-3 rounded-(--radius-screen) bg-surface p-3">
            <span
              aria-hidden="true"
              className={`grid h-9 w-9 shrink-0 place-items-center rounded-(--radius-control) ${at ? "bg-accent text-accent-ink" : "bg-surface-3 text-faint"}`}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8L12 2.5Z" />
              </svg>
            </span>
            <span className={at ? "" : "opacity-70"}>
              <span className="block text-sm font-semibold">{a.title}</span>
              <span className="block text-[0.8125rem] text-muted">{a.description}</span>
              {at && <span className="mt-1 block text-xs text-muted">{t.game.unlockedOn(new Date(at).toLocaleDateString(t.locale))}</span>}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="mt-1 text-xs text-muted">{label}</dt>
      <dd className="score text-xl leading-none">{value}</dd>
    </div>
  );
}
