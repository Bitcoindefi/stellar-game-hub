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
      <dl className="panel mb-6 grid grid-cols-3 gap-3 p-5">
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
          <li key={a.id} className="panel flex items-start gap-3.5 p-3.5">
            {/* Un logro es un agujero en la cartulina: ganado, se le pone la ficha. */}
            <span aria-hidden="true" className={`mt-0.5 h-9 w-9 shrink-0 rounded-full ${at ? "bg-accent" : "bg-hueco shadow-[inset_0_3px_0_var(--canto)]"}`} />
            <span>
              <span className="block font-semibold">{a.title}</span>
              <span className="block text-sm text-muted">{a.description}</span>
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
      <dt className="mt-1.5 text-[0.8125rem] text-muted">{label}</dt>
      <dd className="cifra text-2xl">{value}</dd>
    </div>
  );
}
