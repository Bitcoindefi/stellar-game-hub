"use client";

import type { GameManifest } from "@/lib/games/types";
import { useAuth } from "@/components/auth/AuthProvider";
import { usePlayerProgress } from "@/lib/progress";

export function GameProgressPanel({ game, mode }: { game: GameManifest; mode: "stats" | "achievements" }) {
  const { profileId } = useAuth();
  const p = usePlayerProgress(profileId)[game.id];

  if (mode === "stats") {
    return (
      <dl className="mt-5 space-y-2 text-sm">
        <Row label="Partidas" value={p?.plays ?? 0} />
        {game.sdk && <Row label="Tu récord" value={p?.bestScore ?? 0} accent />}
        {game.achievements.length > 0 && (
          <Row label="Logros" value={`${Object.keys(p?.achievements ?? {}).length} / ${game.achievements.length}`} />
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
            className={`flex items-start gap-3 rounded-xl border p-3 ${at ? "border-accent/40 bg-accent/5" : "border-line bg-surface"}`}
          >
            <span
              aria-hidden="true"
              className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg text-base ${at ? "bg-accent text-accent-ink" : "bg-surface-3 text-faint"}`}
            >
              {at ? "★" : "☆"}
            </span>
            <span>
              <span className="block text-sm font-bold">{a.title}</span>
              <span className="block text-xs text-muted">{a.description}</span>
              {at && (
                <span className="mt-1 block text-[11px] text-accent">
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

function Row({ label, value, accent }: { label: string; value: React.ReactNode; accent?: boolean }) {
  return (
    <div className="flex justify-between">
      <dt className="text-muted">{label}</dt>
      <dd className={`font-mono font-bold ${accent ? "text-accent" : ""}`}>{value}</dd>
    </div>
  );
}
