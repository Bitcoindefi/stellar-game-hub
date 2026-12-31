"use client";

import { useState } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { useT } from "@/components/i18n/I18nProvider";
import { verifiableUntil } from "@/lib/daily/days";
import { dailyGames, getDailyGame } from "@/lib/daily/game";
import { useStoredRuns } from "@/lib/daily/runs";
import { DailyGame } from "./DailyGame";
import { useNow } from "./useDaily";
import { VerifyPanel } from "./VerifyPanel";

/**
 * Las partidas terminadas que esperan su verificación: por ejemplo, porque se
 * canceló la firma o se cerró la pestaña. Sin ninguna, no ocupa lugar. La que
 * se elige se abre ahí mismo y no en un diálogo: el cuadro con que firman
 * algunas wallets quedaría tapado.
 */
export function PendingRuns() {
  const dict = useT();
  const t = dict.daily;
  const { session, ready } = useAuth();
  const now = useNow();
  const stored = useStoredRuns();
  const [chosen, setChosen] = useState<string | null>(null);

  // La elegida sigue a la vista después de verificarse, para mostrar el resultado.
  const shown =
    ready && now !== null
      ? stored
          .filter((r) => (r.state !== "verified" || r.id === chosen) && now < verifiableUntil(r.day) && (!session || r.player === session.address))
          .sort((a, b) => b.score - a.score)
      : [];
  if (now === null || shown.length === 0) return null;

  return (
    <section aria-labelledby="partidas-guardadas" className="mt-12">
      <h2 id="partidas-guardadas" className="heading text-[1.625rem]">
        {t.pendingTitle}
      </h2>
      <p className="mt-1 text-sm text-muted">{t.pendingBody}</p>
      <ul className="mt-3 flex flex-col gap-2">
        {shown.map((r) => {
          const open = r.id === chosen;
          return (
            <li key={r.id} className="panel px-4 py-3">
              <div className="flex items-center gap-3">
                <span className="min-w-0 flex-1">
                  <span className="score block">
                    {r.score.toLocaleString(dict.locale)} <span className="font-normal text-muted">{t.points}</span>
                  </span>
                  <span className="block truncate text-[0.8125rem] text-muted">
                    {dailyGames.length > 1 && `${getDailyGame(r.gameId)?.title ?? r.gameId} · `}
                    {t.moves(r.count.toLocaleString(dict.locale))}
                    {" · "}
                    {r.state === "sent" ? t.pendingSent : t.pendingLeft(Math.floor((verifiableUntil(r.day) - now) / 3_600_000))}
                  </span>
                </span>
                <button type="button" aria-expanded={open} onClick={() => setChosen(open ? null : r.id)} className="btn btn-secondary btn-sm shrink-0">
                  {open ? dict.common.close : t.pendingVerify}
                </button>
              </div>
              {open && (
                <div className="mt-3 max-w-md border-t border-line pt-4">
                  <DailyGame id={r.gameId}>
                    <VerifyPanel key={r.id} run={r} inline />
                  </DailyGame>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
