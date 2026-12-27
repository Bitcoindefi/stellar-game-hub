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
    const nothing = data.games.length === 0;
    return (
      <div>
        <div className="panel p-5 md:p-6">
          <p className="heading text-[1.375rem]">{nothing ? t.noGamesTitle : dict.ux.empty.boardTitle}</p>
          <p className="mt-1.5 max-w-[52ch] text-muted">{nothing ? t.noGamesBody : (emptyHint ?? dict.ux.empty.boardBody)}</p>
          {/* Los puestos, sin nadie. */}
          <ul aria-hidden="true" className="mt-5 flex flex-col gap-2.5">
            {[44, 36, 40].map((width, i) => (
              <li key={width} className="flex items-center gap-4">
                <span className="cifra w-6 text-center text-xl">{i + 1}</span>
                <span className="h-6 rounded-full bg-hueco shadow-[inset_0_3px_0_var(--canto)]" style={{ width: `${width}%` }} />
                <span className="ml-auto h-6 w-16 rounded-full bg-hueco shadow-[inset_0_3px_0_var(--canto)]" />
              </li>
            ))}
          </ul>
        </div>
        {!nothing && emptyAction}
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
    <ol className="flex flex-col gap-1">
      {shown.map((entry) => {
        const isMe = entry.player === me;
        const podium = entry.rank <= 3;
        return (
          <li
            key={entry.player}
            className={`flex items-center gap-4 rounded-(--radius-control) px-3 py-2.5 ${isMe ? "bg-accent text-accent-ink" : podium ? "bg-surface" : ""}`}
            aria-current={isMe ? "true" : undefined}
          >
            <span aria-label={dict.common.rank(entry.rank)} className={`cifra w-8 shrink-0 text-center ${podium ? "text-2xl" : "text-lg"}`}>
              {entry.rank}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">
                {entry.name}
                {isMe && <span className="ml-2 text-[0.8125rem] font-normal">{t.you}</span>}
              </span>
              <span className={`block truncate text-[0.8125rem] ${isMe ? "" : "text-muted"}`}>
                {"games" in entry ? t.inGames(entry.games) : shortAddress(entry.player)}
              </span>
            </span>
            <span className={`cifra shrink-0 text-right ${podium ? "text-2xl" : "text-lg"}`}>
              {"points" in entry ? t.points(format(entry.points)) : format(entry.score)}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
