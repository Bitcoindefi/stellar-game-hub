import type { PointsEntry, RankedEntry } from "./model";

/** Lo que devuelve GET /api/rankings. */
export type RankingResponse =
  | { scope: "game"; configured: boolean; games: string[]; total: number; entries: RankedEntry[] }
  | { scope: "genre" | "all"; configured: boolean; games: string[]; total: number; entries: PointsEntry[] };

export async function fetchRanking(query: string, signal?: AbortSignal): Promise<RankingResponse | null> {
  try {
    const res = await fetch(`/api/rankings${query ? `?${query}` : ""}`, { signal });
    return res.ok ? ((await res.json()) as RankingResponse) : null;
  } catch {
    return null;
  }
}

/**
 * Manda un puntaje al ranking. No avisa si falla: el récord ya quedó guardado
 * en el dispositivo y se vuelve a mandar la próxima vez que se abra el juego.
 * `keepalive` deja que el pedido termine aunque el jugador salga de la página.
 */
export async function reportScore(gameId: string, score: number, address: string, name: string): Promise<boolean> {
  try {
    const res = await fetch("/api/rankings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ gameId, score: Math.floor(score), address, name }),
      keepalive: true,
    });
    return res.ok;
  } catch {
    return false;
  }
}
