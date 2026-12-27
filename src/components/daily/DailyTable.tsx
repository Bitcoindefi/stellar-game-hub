"use client";

import { useState } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { useT } from "@/components/i18n/I18nProvider";
import { Link } from "@/components/i18n/Link";
import { replayHref } from "@/lib/daily/game";
import { ARCADE_ADDRESSES, FAKE_ARCADE } from "@/lib/stellar/arcade";
import { explorerAccountUrl, shortAddress } from "@/lib/stellar/config";
import { PlayIcon } from "./icons";
import { SourceTag } from "./SourceTag";
import { useArcadeQuery } from "./useDaily";

/**
 * La tabla de un día, leída del contrato, con la repetición de cada partida.
 * Muestra direcciones, que es lo que el contrato comprobó. Los nombres del
 * ranking no sirven acá: los informa el navegador, y cualquiera puede ponerle
 * uno a la cuenta de otro. El único nombre es el propio, en la fila propia.
 */
export function DailyTable({ today, titleId }: { today: number | null; /** Con id, la tabla lleva su título, que cambia con el día. */ titleId?: string }) {
  const dict = useT();
  const t = dict.daily;
  const { session, profile } = useAuth();
  const [back, setBack] = useState(0);
  const day = today === null ? null : today - back;
  const { data: rows, error, loading, reload } = useArcadeQuery(day === null ? null : `tabla:${day}`, (arcade, rules) => arcade.top(rules, day as number));
  const format = (n: number) => n.toLocaleString(dict.locale);
  const me = session?.address;

  return (
    <div>
      {titleId && (
        <h2 id={titleId} className="heading mb-3 text-[1.625rem]">
          {back ? t.tableYesterday : t.tableToday}
        </h2>
      )}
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
        <div role="alert" className="panel p-5">
          <p className="font-medium">{t.tableError}</p>
          <p className="mt-1 text-sm text-muted">{t.errors[error].body}</p>
          <button type="button" onClick={reload} className="btn btn-secondary btn-sm mt-3">
            {t.retry}
          </button>
        </div>
      ) : loading || !rows ? (
        <p role="status" className="panel p-5 text-sm text-muted">
          {t.tableLoading}
        </p>
      ) : rows.length === 0 ? (
        <div className="panel p-5">
          <p className="heading text-lg">{back ? t.tableEmptyYesterday : t.tableEmpty}</p>
          {!back && <p className="mt-1 text-sm text-muted">{t.tableEmptyBody}</p>}
        </div>
      ) : (
        <ol className="flex flex-col gap-1">
          {rows.map((row, i) => {
            const mine = row.player === me;
            const address = shortAddress(row.player);
            return (
              <li key={row.player} aria-current={mine ? "true" : undefined} className={`flex items-center gap-3 rounded-(--radius-control) px-3 py-2 ${mine ? "bg-accent text-accent-ink" : i < 3 ? "bg-surface" : ""}`}>
                <span aria-label={dict.common.rank(i + 1)} className={`cifra w-7 shrink-0 text-center ${i < 3 ? "text-2xl" : "text-lg"}`}>
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">
                    {mine ? profile.displayName : address}
                    {mine && <span className="ml-2 text-[0.8125rem] font-normal">{t.you}</span>}
                  </span>
                  <span className="block truncate text-[0.8125rem]">
                    {mine && `${address} · `}
                    {t.moves(format(row.count))}
                  </span>
                </span>
                <span className={`cifra shrink-0 text-right ${i < 3 ? "text-2xl" : "text-lg"}`}>{format(row.score)}</span>
                <Link
                  href={replayHref(day as number, row.player)}
                  aria-label={t.watchLabel(mine ? profile.displayName : address, format(row.score))}
                  className="btn btn-secondary btn-sm shrink-0 max-sm:w-9 max-sm:p-0"
                >
                  <PlayIcon size={12} />
                  <span className="max-sm:hidden">{t.watch}</span>
                </Link>
              </li>
            );
          })}
        </ol>
      )}

      {ARCADE_ADDRESSES && !FAKE_ARCADE && (
        <p className="mt-3 text-[0.8125rem] text-muted">
          <a href={explorerAccountUrl(ARCADE_ADDRESSES.arcade)} target="_blank" rel="noreferrer" className="link">
            {t.seeContract}
          </a>
        </p>
      )}
    </div>
  );
}
