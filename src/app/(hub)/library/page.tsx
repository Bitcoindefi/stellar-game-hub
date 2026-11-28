"use client";

import Link from "next/link";
import { GameCard } from "@/components/games/GameCard";
import { useAuth } from "@/components/auth/AuthProvider";
import { games } from "@/lib/games/catalog";
import { usePlayerProgress } from "@/lib/progress";

export default function LibraryPage() {
  const { profileId, session } = useAuth();
  const progress = usePlayerProgress(profileId);

  const played = games
    .filter((g) => progress[g.id]?.plays)
    .sort((a, b) => (progress[b.id]?.lastPlayedAt ?? 0) - (progress[a.id]?.lastPlayedAt ?? 0));

  return (
    <div className="mx-auto max-w-7xl">
      <h1 className="text-3xl font-black tracking-tight">Biblioteca</h1>
      <p className="mt-1 text-sm text-muted">
        {session ? "Los juegos que abriste con esta cuenta." : "Estás jugando como invitado: tu progreso queda en este navegador."}
      </p>

      {played.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-dashed border-line p-10 text-center">
          <p className="font-bold">Todavía no jugaste nada.</p>
          <Link href="/" className="mt-4 inline-block rounded-lg bg-accent px-5 py-2.5 text-sm font-extrabold text-accent-ink">
            Ir a la tienda
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {played.map((g) => {
            const p = progress[g.id]!;
            return (
              <GameCard
                key={g.id}
                game={g}
                footer={
                  <p className="mt-1 text-xs text-muted">
                    {p.plays} {p.plays === 1 ? "partida" : "partidas"}
                    {g.sdk && p.bestScore > 0 && <> · récord <span className="font-mono text-accent">{p.bestScore}</span></>}
                  </p>
                }
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
