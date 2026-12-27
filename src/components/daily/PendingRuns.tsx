"use client";

import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { useT } from "@/components/i18n/I18nProvider";
import { verifiableUntil } from "@/lib/daily/days";
import { useStoredRuns } from "@/lib/daily/runs";
import { useNow } from "./useDaily";
import { VerifyPanel } from "./VerifyPanel";

/**
 * Las partidas terminadas que esperan su verificación: por ejemplo, porque se
 * canceló la firma o se cerró la pestaña. Sin ninguna, no ocupa lugar.
 */
export function PendingRuns() {
  const dict = useT();
  const t = dict.daily;
  const { session, ready } = useAuth();
  const now = useNow();
  const stored = useStoredRuns();
  const [chosen, setChosen] = useState<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const run = stored.find((r) => r.id === chosen);

  useEffect(() => {
    const d = dialog.current;
    if (run && d && !d.open) d.showModal();
  }, [run]);

  const pending =
    ready && now !== null
      ? stored.filter((r) => r.state !== "verified" && now < verifiableUntil(r.day) && (!session || r.player === session.address)).sort((a, b) => b.score - a.score)
      : [];
  if (pending.length === 0 && !run) return null;

  return (
    <section aria-labelledby="partidas-guardadas" className="mt-9">
      <h2 id="partidas-guardadas" className="heading text-xl">
        {t.pendingTitle}
      </h2>
      <p className="mt-1 text-sm text-muted">{t.pendingBody}</p>
      <ul className="mt-3 border-t border-line">
        {pending.map((r) => (
          <li key={r.id} className="flex items-center gap-3 border-b border-line py-3">
            <span className="min-w-0 flex-1">
              <span className="score block">
                {r.score.toLocaleString(dict.locale)} <span className="font-normal text-muted">{t.points}</span>
              </span>
              <span className="block truncate text-[0.8125rem] text-muted">
                {t.moves(r.count.toLocaleString(dict.locale))}
                {" · "}
                {r.state === "sent"
                  ? t.pendingSent
                  : t.pendingUntil(new Date(verifiableUntil(r.day)).toLocaleTimeString(dict.locale, { hour: "2-digit", minute: "2-digit" }))}
              </span>
            </span>
            <button type="button" onClick={() => setChosen(r.id)} className="btn btn-secondary btn-sm shrink-0">
              {t.pendingVerify}
            </button>
          </li>
        ))}
      </ul>
      <dialog
        ref={dialog}
        aria-label={t.panelLabel}
        onClose={() => setChosen(null)}
        onClick={(e) => e.target === dialog.current && dialog.current?.close()}
        className="m-auto w-[min(420px,calc(100vw-32px))] rounded-(--radius-panel) bg-surface p-0 text-text shadow-2xl shadow-black"
      >
        {run && (
          <div className="p-6">
            <VerifyPanel key={run.id} run={run} />
            <button type="button" onClick={() => dialog.current?.close()} className="btn btn-ghost btn-block mt-3">
              {dict.common.close}
            </button>
          </div>
        )}
      </dialog>
    </section>
  );
}
