"use client";

import Link from "next/link";
import { GameCard, GameGrid } from "@/components/games/GameCard";
import { useAuth } from "@/components/auth/AuthProvider";
import { games } from "@/lib/games/catalog";
import { usePlayerProgress } from "@/lib/progress";

const lastPlayed = new Intl.RelativeTimeFormat("es", { numeric: "auto" });

/** "hoy", "ayer", "hace 3 días": cuándo fue la última partida. */
function when(timestamp: number, now: number) {
  const days = Math.round((timestamp - now) / 86_400_000);
  if (days > -31) return lastPlayed.format(days, "day");
  return lastPlayed.format(Math.round(days / 30), "month");
}

export default function LibraryPage() {
  const { profileId, session } = useAuth();
  const progress = usePlayerProgress(profileId);

  const played = games
    .filter((g) => progress[g.id]?.plays)
    .sort((a, b) => (progress[b.id]?.lastPlayedAt ?? 0) - (progress[a.id]?.lastPlayedAt ?? 0));
  // La fecha de referencia sale del propio progreso: el render queda puro.
  const now = Math.max(0, ...played.map((g) => progress[g.id]!.lastPlayedAt));

  return (
    <div className="mx-auto max-w-7xl">
      <h1 className="marquee text-[clamp(2.25rem,8vw,3.5rem)]">Biblioteca</h1>
      <p className="mt-2 text-muted">
        {session
          ? "Los juegos que abriste con esta cuenta, del más reciente al más viejo."
          : "Estás jugando como invitado: tu progreso queda sólo en este navegador."}
      </p>

      {played.length === 0 ? (
        <div className="mt-8 rounded-(--radius-panel) border border-dashed border-line p-8 text-center sm:p-12">
          <p className="heading text-2xl">Todavía no abriste ningún juego</p>
          <p className="mx-auto mt-2 max-w-sm text-muted">Los que abras van a aparecer acá, con tus partidas y tus récords.</p>
          <Link href="/explorar" className="mt-5 inline-block rounded-lg bg-accent px-6 py-3 font-bold text-accent-ink hover:brightness-95">
            Explorar juegos
          </Link>
        </div>
      ) : (
        <div className="mt-8">
          <GameGrid>
            {played.map((g) => {
              const p = progress[g.id]!;
              return (
                <li key={g.id}>
                  <GameCard
                    game={g}
                    footer={
                      <p className="mt-0.5 truncate text-[0.8125rem] text-muted">
                        {p.plays} {p.plays === 1 ? "partida" : "partidas"}, {when(p.lastPlayedAt, now)}
                        {g.sdk && p.bestScore > 0 && (
                          <>
                            {" "}
                            <span className="score text-accent">récord {p.bestScore.toLocaleString("es-AR")}</span>
                          </>
                        )}
                      </p>
                    }
                  />
                </li>
              );
            })}
          </GameGrid>
        </div>
      )}
    </div>
  );
}
