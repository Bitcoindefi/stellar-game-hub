"use client";

import { useRef, useState } from "react";
import { useT } from "@/components/i18n/I18nProvider";
import { Link } from "@/components/i18n/Link";
import { reportGame, studioErrorCode } from "@/lib/studio/client";
import { REPORT_REASONS, type ReportReason } from "@/lib/studio/registry";

/** Denunciar un juego de la comunidad: un motivo de una lista, sin cuenta ni datos de quien denuncia. */
export function ReportButton({ slug, id }: { slug: string; id: string }) {
  const dict = useT();
  const t = dict.studio.game;
  const dialog = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState<string | null>(null);

  const send = async () => {
    if (!reason) return;
    setState("sending");
    setError(null);
    try {
      await reportGame(slug, reason);
      setState("done");
    } catch (e) {
      const code = studioErrorCode(e);
      setError(dict.studio.errors[code] ?? dict.studio.errors.network);
      setState("idle");
    }
  };

  return (
    <>
      <button type="button" onClick={() => dialog.current?.showModal()} className="btn btn-ghost btn-sm -ml-3">
        {t.report}
      </button>
      <dialog ref={dialog} aria-labelledby="denunciar" className="m-auto w-[min(440px,calc(100vw-32px))] rounded-(--radius-panel) bg-surface p-6 text-text">
        <h2 id="denunciar" className="heading text-lg">
          {t.reportTitle}
        </h2>
        {state === "done" ? (
          <p role="status" className="mt-3">
            {t.reportDone}
          </p>
        ) : (
          <>
            <p className="mt-1.5 text-sm text-muted">{t.reportBody}</p>
            <div className="mt-4 space-y-3" role="radiogroup" aria-labelledby="denunciar">
              {REPORT_REASONS.map((value) => (
                <label key={value} className="flex items-start gap-3">
                  <input type="radio" name="motivo" value={value} checked={reason === value} onChange={() => setReason(value)} className="mt-1 h-4 w-4 shrink-0 accent-current" />
                  <span>{t.reasons[value]}</span>
                </label>
              ))}
            </div>
            {error && (
              <p role="alert" className="mt-3 text-sm text-danger">
                {error}
              </p>
            )}
          </>
        )}
        <p className="mt-5 text-sm text-muted">
          {t.reportOwner}{" "}
          <Link href={`/legal/takedown?juego=${id}`} className="link">
            {t.reportOwnerLink}
          </Link>
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          {state !== "done" && (
            <button type="button" onClick={send} disabled={!reason || state === "sending"} className="btn btn-primary">
              {t.reportSend}
            </button>
          )}
          <button type="button" onClick={() => dialog.current?.close()} className="btn btn-secondary">
            {dict.common.close}
          </button>
        </div>
      </dialog>
    </>
  );
}
