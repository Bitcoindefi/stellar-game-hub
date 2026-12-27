"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth, type Session } from "@/components/auth/AuthProvider";
import { ConnectButton } from "@/components/auth/ConnectButton";
import { useT } from "@/components/i18n/I18nProvider";
import { Link } from "@/components/i18n/Link";
import { FAKE_STUDIO, getStudio, type Release } from "@/lib/stellar/studio";
import { loadStatus, previewPath, retireOwnGame, savedKeys, studioErrorCode } from "@/lib/studio/client";
import { communityId } from "@/lib/studio/ids";
import type { GameStatus } from "@/lib/studio/service";
import { Notes } from "./PublishForm";

/**
 * Mis juegos: lo que esta cuenta firmó en el contrato, cruzado con lo que tiene
 * el hub. El contrato dice qué es de quién; el hub, en qué está cada uno.
 */
type Row = { slug: string; status: GameStatus | null; release: Release | null };

export function MyGames() {
  const dict = useT();
  const t = dict.studio.mine;
  const { session, ready } = useAuth();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const address = session?.address ?? null;

  const load = useCallback(async () => {
    if (!address) return;
    try {
      const [{ games }, releases] = await Promise.all([
        loadStatus(address, savedKeys()),
        // Si la red no contesta, igual se ve lo que sabe el hub.
        getStudio()
          ?.then((s) => s.releasesOf(address))
          .catch(() => null) ?? null,
      ]);
      const own = games.filter((g) => g.author === address);
      const slugs = [...new Set([...own.map((g) => g.slug), ...(releases ?? []).map((r) => r.slug)])];
      setRows(slugs.map((slug) => ({ slug, status: own.find((g) => g.slug === slug) ?? null, release: releases?.find((r) => r.slug === slug) ?? null })));
      setError(null);
    } catch (e) {
      const code = studioErrorCode(e);
      setError(dict.studio.errors[code] ?? dict.studio.errors.network);
    }
  }, [address, dict]);

  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    return () => clearTimeout(timer);
  }, [load]);

  if (ready && !session) {
    return (
      <div className="panel mt-8 max-w-[36rem] p-6">
        <p className="mb-4 text-muted">{t.signIn}</p>
        <ConnectButton primary />
      </div>
    );
  }
  return (
    <div className="mt-8">
      {error && (
        <div role="alert" className="mb-6 max-w-[44rem] rounded-(--radius-control) border border-danger px-3 py-2.5 text-sm">
          {error}{" "}
          <button type="button" onClick={load} className="link">
            {dict.studio.retry}
          </button>
        </div>
      )}
      {rows === null ? (
        !error && (
          <p role="status" className="text-muted">
            {t.loading}
          </p>
        )
      ) : rows.length === 0 ? (
        <p className="text-muted">{t.empty}</p>
      ) : (
        <ul className="border-t border-line">
          {rows.map((row) => (
            <li key={row.slug} className="border-b border-line py-6">
              <GameRow {...row} session={session!} onChange={load} />
            </li>
          ))}
        </ul>
      )}
      <Link href="/publicar" className="btn btn-primary mt-8">
        {dict.studio.navPublish}
      </Link>
    </div>
  );
}

/** En qué está: lo último que mandó si está pendiente o rechazado, y si no, lo publicado. */
function stateOf({ status, release }: Omit<Row, "slug">): string {
  if (release?.retired || (status?.retiredAt && !status.candidate)) return "retired";
  if (status?.candidate) return status.candidate.state;
  if (status?.live) return "approved";
  return "signed";
}

function GameRow({ slug, status, release, session, onChange }: Row & { session: Session; onChange: () => Promise<void> }) {
  const dict = useT();
  const t = dict.studio.mine;
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const state = stateOf({ status, release });
  const candidate = status?.candidate ?? null;
  const live = status?.live ?? null;
  const key = savedKeys()[slug];
  const title = status?.title ?? slug;
  const retired = state === "retired";
  const [code, ...detail] = (candidate?.reason ?? "").split(": ");
  const reason = candidate?.state === "failed" ? dict.studio.problems[code]?.(detail.join(": ")) : candidate?.reason;
  const signedOnly = state === "signed" || state === "uploading";
  const tone = state === "approved" ? "text-ok" : state === "rejected" || state === "failed" ? "text-danger" : "text-muted";

  const retire = async () => {
    setBusy(true);
    setError(null);
    try {
      await retireOwnGame(session, slug, release?.retired ?? false);
      dialog.current?.close();
      await onChange();
    } catch (e) {
      const errorCode = studioErrorCode(e);
      setError(dict.studio.errors[errorCode] ?? dict.studio.errors.network);
    } finally {
      setBusy(false);
    }
  };
  /** Sólo en el estudio simulado: lo que en producción hace el dueño del hub. */
  const decide = async (op: "approve" | "reject") => {
    await fetch("/api/studio/simulated", { method: "POST", body: JSON.stringify({ op, slug, build: candidate?.build, reason: t.simReason }) });
    await onChange();
  };

  return (
    <article className="grid gap-x-8 gap-y-4 md:grid-cols-[minmax(0,1fr)_auto]">
      <div className="min-w-0">
        <h2 className="heading text-lg">{title}</h2>
        <p className="mt-1 text-sm">
          <span className={tone}>{t.states[state]}</span>
          {candidate && !retired && <span className="text-muted">, {t.version(candidate.version).toLowerCase()}</span>}
          {live && candidate && <span className="text-muted">. {t.liveVersion(live.version)}.</span>}
        </p>
        {state === "review" && <p className="mt-1 text-sm text-muted">{t.reviewHint}</p>}
        {signedOnly && <p className="mt-1 text-sm text-muted">{t.signedHint}</p>}
        {(state === "rejected" || state === "failed") && (
          <p className="mt-2 max-w-[60ch] text-sm">
            {reason ? (
              <>
                <span className="text-muted">{t.reason}</span> {reason}
              </>
            ) : (
              <span className="text-muted">{t.noKey}</span>
            )}
          </p>
        )}
        {state === "review" && <Notes notes={candidate?.notes ?? []} />}
      </div>
      <div className="flex flex-wrap content-start items-start gap-2">
        {candidate?.preview && key && (
          <Link href={previewPath(slug, key)} className="btn btn-secondary btn-sm">
            {t.try}
          </Link>
        )}
        {live && !retired && (
          <Link href={`/games/${communityId(slug)}`} className="btn btn-secondary btn-sm">
            {t.see}
          </Link>
        )}
        {state !== "review" && (
          <Link href={`/publicar?juego=${slug}`} className="btn btn-secondary btn-sm">
            {signedOnly ? t.retry : t.update}
          </Link>
        )}
        {!retired && release && (
          <button type="button" onClick={() => dialog.current?.showModal()} className="btn btn-ghost btn-sm">
            {t.retire}
          </button>
        )}
        {FAKE_STUDIO && state === "review" && (
          <>
            <button type="button" onClick={() => decide("approve")} className="btn btn-get">
              {t.simApprove}
            </button>
            <button type="button" onClick={() => decide("reject")} className="btn btn-get">
              {t.simReject}
            </button>
          </>
        )}
      </div>

      <dialog ref={dialog} aria-labelledby={`retirar-${slug}`} className="m-auto w-[min(420px,calc(100vw-32px))] rounded-(--radius-panel) bg-surface p-6 text-text">
        <h3 id={`retirar-${slug}`} className="heading text-lg">
          {t.retireTitle(title)}
        </h3>
        <p className="mt-2 text-sm text-muted">{t.retireBody}</p>
        {error && (
          <p role="alert" className="mt-3 text-sm text-danger">
            {error}
          </p>
        )}
        <div className="mt-5 flex flex-wrap gap-2">
          <button type="button" onClick={retire} disabled={busy} className="btn btn-primary">
            {busy ? t.retiring : t.retireConfirm}
          </button>
          <button type="button" onClick={() => dialog.current?.close()} disabled={busy} className="btn btn-secondary">
            {t.cancel}
          </button>
        </div>
      </dialog>
    </article>
  );
}
