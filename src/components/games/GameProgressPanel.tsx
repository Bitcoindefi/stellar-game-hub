"use client";

import type { GameManifest } from "@/lib/games/types";
import { useAuth } from "@/components/auth/AuthProvider";
import { usePlayerProgress } from "@/lib/progress";

/** Lo que este jugador lleva hecho en un juego: partidas, récord y logros. */
export function GameProgressPanel({ game, mode }: { game: GameManifest; mode: "stats" | "achievements" }) {
  const { profileId } = useAuth();
  const p = usePlayerProgress(profileId)[game.id];

  if (mode === "stats") {
    // Sin partidas no hay nada que contar: la ficha no muestra ceros.
    if (!p?.plays) return null;
    return (
      <dl className="mt-6 grid grid-cols-3 gap-3 border-t border-line pt-5">
        <Stat label={p.plays === 1 ? "Partida" : "Partidas"} value={p.plays} />
        {game.sdk && <Stat label="Tu récord" value={p.bestScore} accent />}
        {game.achievements.length > 0 && (
          <Stat label="Logros" value={`${Object.keys(p.achievements).length}/${game.achievements.length}`} />
        )}
      </dl>
    );
  }

  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {game.achievements.map((a) => {
        const at = p?.achievements[a.id];
        return (
          <li
            key={a.id}
            className={`flex items-start gap-3 rounded-(--radius-panel) border p-3 ${at ? "border-accent/40 bg-accent/5" : "border-line bg-surface"}`}
          >
            <span
              aria-hidden="true"
              className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg text-base ${at ? "bg-accent text-accent-ink" : "bg-surface-3 text-faint"}`}
            >
              {at ? "★" : "☆"}
            </span>
            <span>
              <span className="block font-semibold">{a.title}</span>
              <span className="block text-sm text-muted">{a.description}</span>
              {at && (
                <span className="mt-1 block text-xs text-accent">
                  Desbloqueado el {new Date(at).toLocaleDateString("es-AR")}
                </span>
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function Stat({ label, value, accent }: { label: string; value: React.ReactNode; accent?: boolean }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="mt-1 text-[0.8125rem] text-muted">{label}</dt>
      <dd className={`score text-3xl leading-none ${accent ? "text-accent" : ""}`}>{value}</dd>
    </div>
  );
}
