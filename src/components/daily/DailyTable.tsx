"use client";

import { useState } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { useT } from "@/components/i18n/I18nProvider";
import { Link } from "@/components/i18n/Link";
import { replayHref } from "@/lib/daily/game";
import { ARCADE_ADDRESSES, FAKE_ARCADE, type Row } from "@/lib/stellar/arcade";
import { explorerAccountUrl, shortAddress } from "@/lib/stellar/config";
import { PlayIcon } from "./icons";
import { useDailyGame } from "./DailyGame";
import { SourceTag } from "./SourceTag";
import { useArcadeQuery } from "./useDaily";

/**
 * La tabla de un día, leída del contrato, con la repetición de cada partida.
 * Muestra direcciones, que es lo que el contrato comprobó. Los nombres del
 * ranking no sirven acá: los informa el navegador, y cualquiera puede ponerle
 * uno a la cuenta de otro. El único nombre es el propio, en la fila propia.
 */
export function DailyTable({ today, titleId }: { today: number | null; /** Con id, la tabla lleva su título, que cambia con el día. */ titleId?: string }) {
  const t = useT().daily;
  const [back, setBack] = useState(0);
  const day = today === null ? null : today - back;
  const query = useDay(day);
  // El día arranca vacío, a las 00:00 UTC: mientras tanto se ve también la de ayer.
  const fresh = back === 0 && query.data?.length === 0;
  const before = useDay(fresh && day !== null ? day - 1 : null);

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

      {query.error ? (
        <div role="alert" className="panel p-5">
          <p className="font-medium">{t.tableError}</p>
          <p className="mt-1 text-sm text-muted">{t.errors[query.error].body}</p>
          <button type="button" onClick={query.reload} className="btn btn-secondary btn-sm mt-3">
            {t.retry}
          </button>
        </div>
      ) : query.loading || !query.data ? (
        <p role="status" className="panel p-5 text-sm text-muted">
          {t.tableLoading}
        </p>
      ) : query.data.length === 0 ? (
        <>
          <EmptyDay yesterday={back > 0} />
          {fresh && day !== null && before.data && before.data.length > 0 && (
            <section aria-labelledby="tabla-de-ayer" className="mt-8">
              <h3 id="tabla-de-ayer" className="heading mb-3 text-xl">
                {t.tableYesterday}
              </h3>
              <Rows rows={before.data} day={day - 1} />
            </section>
          )}
        </>
      ) : (
        <Rows rows={query.data} day={day as number} />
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

const useDay = (day: number | null) => useArcadeQuery(day === null ? null : `tabla:${day}`, (arcade, rules) => arcade.top(rules, day as number));

/** Un día sin partidas: los tres primeros puestos, vacíos, y el de arriba con la ficha para ir a buscarlo. */
function EmptyDay({ yesterday }: { yesterday: boolean }) {
  const t = useT().daily;
  const hole = "rounded-full bg-hueco shadow-[inset_0_3px_0_var(--canto)]";
  return (
    <div>
      <p className="heading text-xl">{yesterday ? t.tableEmptyYesterday : t.tableEmpty}</p>
      {!yesterday && <p className="mt-1 text-muted">{t.tableEmptyBody}</p>}
      <ol aria-hidden="true" className="mt-4 flex flex-col gap-1">
        {[1, 2, 3].map((place) => (
          <li key={place} className="flex h-15 items-center gap-3 rounded-(--radius-control) bg-surface px-3">
            <span className="cifra w-7 shrink-0 text-center text-2xl">{place}</span>
            <span className={`h-5 ${hole}`} style={{ width: `${46 - place * 7}%` }} />
            <span className={`ml-auto h-5 w-16 ${hole}`} />
          </li>
        ))}
      </ol>
    </div>
  );
}

function Rows({ rows, day }: { rows: Row[]; day: number }) {
  const dict = useT();
  const t = dict.daily;
  const { session, profile } = useAuth();
  const gameId = useDailyGame()?.id ?? "";
  const format = (n: number) => n.toLocaleString(dict.locale);
  const me = session?.address;
  return (
    <ol className="flex flex-col gap-1">
      {rows.map((row, i) => {
        const mine = row.player === me;
        const address = shortAddress(row.player);
        return (
          <li
            key={row.player}
            aria-current={mine ? "true" : undefined}
            className={`flex items-center gap-3 rounded-(--radius-control) px-3 py-2 ${mine ? "bg-accent text-accent-ink" : i < 3 ? "bg-surface" : ""}`}
          >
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
            <Link href={replayHref(gameId, day, row.player)} aria-label={t.watchLabel(mine ? profile.displayName : address, format(row.score))} className="btn btn-secondary btn-sm shrink-0 max-sm:w-9 max-sm:p-0">
              <PlayIcon size={12} />
              <span className="max-sm:hidden">{t.watch}</span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
