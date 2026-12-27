"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { useT } from "@/components/i18n/I18nProvider";
import { Link } from "@/components/i18n/Link";
import { dailyGame, replayHref } from "@/lib/daily/game";
import { fetchRanking } from "@/lib/rankings/client";
import { ARCADE_ADDRESSES } from "@/lib/stellar/arcade";
import { explorerAccountUrl, shortAddress } from "@/lib/stellar/config";
import { PlayIcon } from "./icons";
import { SourceTag } from "./SourceTag";
import { useArcadeQuery } from "./useDaily";

/**
 * La tabla de un día, leída del contrato, con la repetición de cada partida.
 * El contrato guarda direcciones, no nombres: el nombre es el que cada jugador
 * eligió en el hub, y al lado va siempre la dirección, que es lo comprobado.
 */
export function DailyTable({ today, limit }: { today: number | null; limit?: number }) {
  const dict = useT();
  const t = dict.daily;
  const { session } = useAuth();
  const [back, setBack] = useState(0);
  const day = today === null ? null : today - back;
  const { data: rows, error, loading, reload } = useArcadeQuery(day === null ? null : `tabla:${day}`, (arcade, rules) => arcade.top(rules, day as number));
  const names = useNames();
  const format = (n: number) => n.toLocaleString(dict.locale);
  const me = session?.address;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 pb-3">
        <SourceTag verified />
        <div role="group" aria-label={t.chooseDay} className="flex gap-2">
          {[t.today, t.yesterday].map((label, i) => (
            <button key={label} type="button" onClick={() => setBack(i)} aria-pressed={back === i} className="tag">
              {label}
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <div role="alert" className="border-t border-line py-6">
          <p className="font-medium">{t.tableError}</p>
          <p className="mt-1 text-sm text-muted">{t.errors[error].body}</p>
          <button type="button" onClick={reload} className="btn btn-secondary btn-sm mt-3">
            {t.retry}
          </button>
        </div>
      ) : loading || !rows ? (
        <p role="status" className="border-t border-line py-6 text-sm text-muted">
          {t.tableLoading}
        </p>
      ) : rows.length === 0 ? (
        <div className="border-t border-line py-6">
          <p className="font-medium">{back ? t.tableEmptyYesterday : t.tableEmpty}</p>
          {!back && <p className="mt-1 text-sm text-muted">{t.tableEmptyBody}</p>}
        </div>
      ) : (
        <ol className="border-t border-line">
          {(limit ? rows.slice(0, limit) : rows).map((row, i) => {
            const mine = row.player === me;
            const name = names.get(row.player);
            return (
              <li key={row.player} aria-current={mine ? "true" : undefined} className="flex items-center gap-3 border-b border-line py-3">
                <span aria-label={dict.common.rank(i + 1)} className="score w-7 shrink-0 text-center text-muted">
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block truncate font-medium ${mine ? "text-accent" : ""}`}>
                    {name ?? shortAddress(row.player)}
                    {mine && <span className="ml-2 text-[0.8125rem] font-normal text-muted">{t.you}</span>}
                  </span>
                  <span className="block truncate text-[0.8125rem] text-faint">
                    {name && `${shortAddress(row.player)} · `}
                    {t.moves(format(row.count))}
                  </span>
                </span>
                <span className="score shrink-0 text-right">{format(row.score)}</span>
                <Link
                  href={replayHref(day as number, row.player)}
                  aria-label={t.watchLabel(name ?? shortAddress(row.player), format(row.score))}
                  className="btn btn-get shrink-0 max-sm:h-10 max-sm:w-10 max-sm:p-0"
                >
                  <PlayIcon size={12} />
                  <span className="max-sm:hidden">{t.watch}</span>
                </Link>
              </li>
            );
          })}
        </ol>
      )}

      {ARCADE_ADDRESSES && (
        <p className="mt-3 text-[0.8125rem] text-muted">
          <a href={explorerAccountUrl(ARCADE_ADDRESSES.arcade)} target="_blank" rel="noreferrer" className="link">
            {t.seeContract}
          </a>
        </p>
      )}
    </div>
  );
}

/** Los nombres que eligieron en el hub los jugadores que ya informaron algún puntaje de este juego. */
function useNames(): Map<string, string> {
  const [names, setNames] = useState<Map<string, string>>(() => new Map());
  useEffect(() => {
    if (!dailyGame) return;
    const ctrl = new AbortController();
    void fetchRanking(`juego=${encodeURIComponent(dailyGame.id)}`, ctrl.signal).then((data) => {
      if (!ctrl.signal.aborted && data) setNames(new Map(data.entries.map((e) => [e.player, e.name])));
    });
    return () => ctrl.abort();
  }, []);
  return names;
}
