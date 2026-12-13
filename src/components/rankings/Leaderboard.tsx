"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { useT } from "@/components/i18n/I18nProvider";
import { fetchRanking, type RankingResponse } from "@/lib/rankings/client";
import { shortAddress, type PointsEntry, type RankedEntry } from "@/lib/rankings/model";

type Loaded = { key: string; data: RankingResponse | null };

/**
 * Una tabla de posiciones. `query` es la misma query string de la API:
 * `juego=<id>`, `genero=<género>` o vacía para el ranking general.
 */
export function Leaderboard({
  query,
  limit,
  emptyHint,
  emptyAction,
}: {
  query: string;
  limit?: number;
  emptyHint?: React.ReactNode;
  /** Lo que se ofrece debajo de una tabla vacía (por ejemplo, los juegos para sumar el primer puntaje). */
  emptyAction?: React.ReactNode;
}) {
  const dict = useT();
  const t = dict.ranking;
  const { session } = useAuth();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [attempt, setAttempt] = useState(0);
  const key = `${query}|${attempt}`;
  const loading = loaded?.key !== key;

  useEffect(() => {
    const ctrl = new AbortController();
    fetchRanking(query, ctrl.signal).then((data) => {
      if (!ctrl.signal.aborted) setLoaded({ key, data });
    });
    return () => ctrl.abort();
  }, [key, query]);

  if (loading) {
    return (
      <p role="status" className="py-6 text-sm text-muted">
        {t.loading}
      </p>
    );
  }
  const data = loaded.data;
  if (!data) {
    return (
      <div className="py-6">
        <p className="text-sm text-muted">{t.error}</p>
        <button type="button" onClick={() => setAttempt((n) => n + 1)} className="btn btn-secondary btn-sm mt-3">
          {dict.common.retry}
        </button>
      </div>
    );
  }
  if (data.entries.length === 0) {
    return (
      <div className="py-6">
        <p className="font-medium">{data.games.length === 0 ? t.noGamesTitle : t.emptyTitle}</p>
        <p className="mt-1 text-sm text-muted">{data.games.length === 0 ? t.noGamesBody : (emptyHint ?? t.emptyBody)}</p>
        {data.games.length > 0 && emptyAction}
      </div>
    );
  }

  const format = (n: number) => n.toLocaleString(dict.locale);
  const me = session?.address;
  const entries: (RankedEntry | PointsEntry)[] = data.entries;
  const rows = limit ? entries.slice(0, limit) : entries;
  // En la versión corta, quien está más abajo igual ve su fila al final.
  const mine = me ? entries.find((e) => e.player === me) : undefined;
  const shown = mine && !rows.includes(mine) ? [...rows, mine] : rows;

  return (
    <ol className="border-t border-line">
      {shown.map((entry) => {
        const isMe = entry.player === me;
        return (
          <li key={entry.player} className="flex items-center gap-3 border-b border-line py-3" aria-current={isMe ? "true" : undefined}>
            <span aria-label={dict.common.rank(entry.rank)} className="score w-8 shrink-0 text-center text-muted">
              {entry.rank}
            </span>
            <span className="min-w-0 flex-1">
              <span className={`block truncate font-medium ${isMe ? "text-accent" : ""}`}>
                {entry.name}
                {isMe && <span className="ml-2 text-[0.8125rem] font-normal text-muted">{t.you}</span>}
              </span>
              <span className="block truncate text-[0.8125rem] text-faint">
                {"games" in entry ? t.inGames(entry.games) : shortAddress(entry.player)}
              </span>
            </span>
            <span className="score shrink-0 text-right">
              {"points" in entry ? t.points(format(entry.points)) : format(entry.score)}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
