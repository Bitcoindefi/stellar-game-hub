"use client";

import { ConnectButton } from "@/components/auth/ConnectButton";
import { useAuth } from "@/components/auth/AuthProvider";
import { useT } from "@/components/i18n/I18nProvider";
import { Link } from "@/components/i18n/Link";
import { useEffect, useRef } from "react";
import { badgesIn, badgesOf } from "@/lib/daily/badges";
import { dailyHref, dailyPlayHref } from "@/lib/daily/game";
import type { StoredRun } from "@/lib/daily/runs";
import { FAKE_ARCADE, explorerTxUrl, type ArcadeErrorCode, type Receipt } from "@/lib/stellar/arcade";
import { shortAddress } from "@/lib/stellar/config";
import { RunReplay } from "./BoardView";
import { CheckIcon, Spinner } from "./icons";
import { LightsRun } from "./LightsView";
import { useArcadeQuery } from "./useDaily";
import { useVerification, type VerifyState } from "./useVerification";

/**
 * Una partida terminada y su verificación. Un solo botón y una sola firma; el
 * resto son esperas, y cada falla dice qué pasó y ofrece una salida. Se monta
 * con `key={run.id}`.
 */
export function VerifyPanel({
  run,
  onPlayAgain,
  onNewBoard,
  onBusy,
  inline = false,
}: {
  run: StoredRun;
  /** Vuelve a empezar el tablero. Sólo adentro del launcher. */
  onPlayAgain?: () => void;
  /** Vuelve a pedir el tablero: el día de esta partida ya pasó. */
  onNewBoard?: () => void;
  /** true mientras hay una firma pedida o un envío sin confirmar. */
  onBusy?: (busy: boolean) => void;
  /** El puntaje y las jugadas ya se ven al lado: no se repiten. */
  inline?: boolean;
}) {
  const dict = useT();
  const t = dict.daily;
  const { session, connectWallet, connectCosmos, loginPasskey } = useAuth();
  const { state, signer, verify, retry, fund } = useVerification(run, session);
  // La sesión del hub sigue, pero la wallet o la passkey ya no están conectadas en este navegador.
  const reconnect = async () => {
    const connect = session && { wallet: connectWallet, cosmos: connectCosmos, passkey: loginPasskey }[session.kind];
    if (connect && (await connect())) retry();
  };
  const format = (n: number) => n.toLocaleString(dict.locale);
  const busy = BUSY.has(state.step);
  useEffect(() => {
    onBusy?.(busy);
    return () => onBusy?.(false);
  }, [busy, onBusy]);

  if (!signer && state.step !== "verified") {
    return (
      <Layout run={run} score={inline ? null : format(run.score)}>
        <Message title={t.savedHere} body={t.otherAccount} />
        {!session && (
          <div className="mt-4">
            <ConnectButton primary block />
          </div>
        )}
      </Layout>
    );
  }

  const inLauncher = onPlayAgain !== undefined;
  const byWallet = signer !== null && signer.kind !== "passkey";
  const message = announce(state, byWallet, t);
  // En el launcher de un celular, el ticket del juego ya dice quién la confirmó: acá quedan el puntaje y el puesto.
  const tight = inLauncher && state.step === "verified";
  const title = tight ? (
    <>
      {message.title}
      <span className="score ml-auto text-lg text-text sm:hidden">{format(state.receipt.score)}</span>
    </>
  ) : (
    message.title
  );
  const body = message.place ? (
    <>
      <span className={tight ? "max-sm:hidden" : ""}>{message.body} </span>
      {message.place}
    </>
  ) : (
    message.body
  );

  return (
    <Layout run={run} score={inline ? null : format(state.step === "verified" ? state.receipt.score : run.score)} state={state.step} compact={tight}>
      {/* Lo que cambia mientras se verifica se anuncia; el foco no se mueve. */}
      <div role="status">
        <Message
          title={title}
          body={body}
          tone={state.step === "error" && !CALM.has(state.code) ? "danger" : state.step === "verified" ? "ok" : undefined}
        />
      </div>

      {(state.step === "ready" || state.step === "preparing") && (
        <>
          <button type="button" onClick={verify} disabled={state.step === "preparing"} className="btn btn-primary btn-lg btn-block mt-4">
            {state.step === "preparing" ? t.preparing : FAKE_ARCADE ? t.simVerify : t.verify}
          </button>
          <p className="mt-3 text-[0.8125rem] text-muted">{FAKE_ARCADE ? t.simSign : `${byWallet ? t.signWithWallet : t.signWithPasskey} ${t.signOnly}`}</p>
        </>
      )}

      {(state.step === "signing" || state.step === "settling" || state.step === "funding") && (
        <div className="mt-5">
          <Spinner />
        </div>
      )}

      {state.step === "replaying" &&
        (run.gameId === "apagon" ? (
          <LightsRun
            seed={run.seed}
            moves={run.moves}
            count={run.count}
            className="mx-auto mt-4 w-44"
            caption={(done) => (
              <p aria-hidden="true" className="score mt-2 text-center text-sm text-muted">
                {done} / {run.count}
              </p>
            )}
          />
        ) : (
          <RunReplay seed={run.seed} moves={run.moves} count={run.count} className="mx-auto mt-4 w-44" />
        ))}

      {state.step === "verified" && <Verified run={run} receipt={state.receipt} onPlayAgain={onPlayAgain} />}

      {state.step === "error" && (
        <div className="mt-4 flex flex-col gap-2">
          <ErrorAction gameId={run.gameId} code={state.code} onRetry={retry} onVerify={verify} onFund={fund} onReconnect={reconnect} onPlay={state.code === "day_closed" ? onNewBoard : onPlayAgain} />
          {!NO_RETRY.has(state.code) && <p className="mt-1 text-[0.8125rem] text-muted">{t.savedHere}</p>}
        </div>
      )}
    </Layout>
  );
}

const BUSY = new Set<VerifyState["step"]>(["signing", "replaying"]);
/** Fallas que no se arreglan insistiendo: lo que queda es jugar otra. */
const NO_RETRY = new Set<ArcadeErrorCode>(["day_closed", "illegal", "score_mismatch"]);
/** Lo que no es una falla sino un paso más: va sin rojo. */
const CALM = new Set<ArcadeErrorCode>(["no_account", "unconfirmed", "cancelled", "session", "day_closed", "busy"]);
/** Fallas de la firma o del envío: volver a tocar lleva derecho a firmar. */
const SIGN_AGAIN = new Set<ArcadeErrorCode>(["cancelled", "nobody_pays", "failed", "wallet_changed"]);

function ErrorAction({
  gameId,
  code,
  onRetry,
  onVerify,
  onFund,
  onReconnect,
  onPlay,
}: {
  gameId: string;
  code: ArcadeErrorCode;
  onRetry: () => void;
  onVerify: () => void;
  onFund: () => void;
  onReconnect: () => void;
  onPlay?: () => void;
}) {
  const t = useT().daily;
  if (NO_RETRY.has(code)) {
    return onPlay ? (
      <button type="button" onClick={onPlay} className="btn btn-primary btn-lg btn-block">
        {t.playToday}
      </button>
    ) : (
      <Link href={dailyPlayHref(gameId)} className="btn btn-primary btn-lg btn-block">
        {t.playToday}
      </Link>
    );
  }
  const actions: Partial<Record<ArcadeErrorCode, [string, () => void]>> = {
    no_account: [t.activate, onFund],
    session: [t.signInAgain, onReconnect],
    unconfirmed: [t.lookAgain, onRetry],
  };
  const [label, action] = actions[code] ?? [t.retry, SIGN_AGAIN.has(code) ? onVerify : onRetry];
  return (
    <button type="button" onClick={action} className="btn btn-primary btn-lg btn-block">
      {label}
    </button>
  );
}

type DailyText = ReturnType<typeof useT>["daily"];

function announce(state: VerifyState, byWallet: boolean, t: DailyText): { title: string; body: string; place?: string } {
  const place = state.step === "verified" ? (state.receipt.bestToday ? t.verifiedBest : t.verifiedNotBest) : "";
  if (FAKE_ARCADE) {
    // Sin contrato detrás, los textos no pueden decir que lo hay.
    if (state.step === "preparing" || state.step === "ready") return { title: t.readyTitle, body: t.simReadyBody };
    if (state.step === "signing") return { title: t.simSigningTitle, body: t.simSign };
    if (state.step === "replaying") return { title: t.simReplayingTitle, body: t.simReplayingBody };
    if (state.step === "verified") return { title: t.simVerifiedTitle, body: t.simVerifiedBody, place };
  }
  switch (state.step) {
    case "preparing":
    case "ready":
      return { title: t.readyTitle, body: t.readyBody };
    case "funding":
      return { title: t.fundingTitle, body: "" };
    case "signing":
      return { title: byWallet ? t.signingWalletTitle : t.signingTitle, body: t.signingBody };
    case "replaying":
      return { title: t.replayingTitle, body: t.replayingBody };
    case "settling":
      return { title: t.settlingTitle, body: t.settlingBody };
    case "verified":
      return { title: t.verifiedTitle, body: t.verifiedBody, place };
    case "error":
      return t.errors[state.code] ?? t.errors.failed;
  }
}

function Verified({ run, receipt, onPlayAgain }: { run: StoredRun; receipt: Receipt; onPlayAgain?: () => void }) {
  const dict = useT();
  const t = dict.daily;
  const badges = badgesIn(badgesOf(run.gameId, dict), receipt.newBadges);
  // El puesto sale de volver a leer la tabla, ya con esta partida adentro.
  const { data: place } = useArcadeQuery(`puesto:${run.id}`, async (arcade) => (await arcade.top(run.rules, run.day)).findIndex((row) => row.player === run.player) + 1);
  // En el launcher de un celular va todo más junto: arriba tiene que entrar el ticket del juego, con su sello.
  const inLauncher = onPlayAgain !== undefined;
  return (
    <>
      <dl className={`infobox mt-4 text-sm ${inLauncher ? "max-sm:flex max-sm:flex-wrap" : ""}`}>
        <Fact label={t.streak} tight={inLauncher}>
          {t.streakDays(receipt.streak)}
        </Fact>
        {Boolean(place) && (
          <Fact label={t.place} tight={inLauncher}>
            {place}
          </Fact>
        )}
        {receipt.hash && (
          <Fact label={FAKE_ARCADE ? t.simTransaction : t.transaction} tight={inLauncher}>
            {FAKE_ARCADE ? (
              <span className="font-normal text-muted">{t.simNoTransaction}</span>
            ) : (
              <a href={explorerTxUrl(receipt.hash)} target="_blank" rel="noreferrer" aria-label={t.seeTx} className="link">
                {shortAddress(receipt.hash)}
              </a>
            )}
          </Fact>
        )}
        {badges.length > 0 && <p className="w-full px-3 py-2.5">{t.newBadges(badges.map((badge) => badge.earned))}</p>}
      </dl>
      {onPlayAgain && (
        <div className="mt-4 grid gap-2 max-sm:grid-cols-2">
          <button type="button" onClick={onPlayAgain} className="btn btn-primary btn-lg max-sm:px-2">
            {t.playAgain}
          </button>
          <Link href={dailyHref(run.gameId)} className="btn btn-secondary btn-lg max-sm:px-2">
            {t.seeTable}
          </Link>
        </div>
      )}
    </>
  );
}

function Fact({ label, tight, children }: { label: string; tight: boolean; children: React.ReactNode }) {
  return (
    <div
      className={`flex items-baseline justify-between gap-x-4 px-3 py-2.5 ${tight ? "max-sm:flex-1 max-sm:flex-col max-sm:justify-start max-sm:border-line max-sm:py-2 max-sm:not-first:border-l max-sm:not-first:border-t-0" : ""}`}
    >
      <dt className={`text-muted ${tight ? "max-sm:text-[0.8125rem]" : ""}`}>{label}</dt>
      <dd className="score">{children}</dd>
    </div>
  );
}

export function Message({ title, body, tone }: { title: React.ReactNode; body: React.ReactNode; tone?: "ok" | "danger" }) {
  return (
    <>
      <p className={`heading flex items-center gap-2 text-base ${tone === "ok" ? "text-ok" : tone === "danger" ? "text-danger" : ""}`}>
        {tone === "ok" && <CheckIcon size={18} />}
        {title}
      </p>
      {body && <p className="mt-1.5 text-sm text-muted">{body}</p>}
    </>
  );
}

function Layout({
  run,
  score,
  state,
  compact = false,
  children,
}: {
  run: StoredRun;
  score: string | null;
  state?: VerifyState["step"];
  /** En un celular, sin el puntaje grande: ya va en el título y en el ticket del juego. */
  compact?: boolean;
  children: React.ReactNode;
}) {
  const dict = useT();
  const root = useRef<HTMLDivElement>(null);
  // Al cambiar de paso desaparece el botón que se tocó: el foco se queda acá y no vuelve al principio de la página.
  useEffect(() => {
    if (document.activeElement === document.body) root.current?.focus({ preventScroll: true });
  }, [state]);
  return (
    <div ref={root} tabIndex={-1} style={{ outline: "none" }} data-verify={state}>
      {score !== null && (
        <div className={compact ? "max-sm:hidden" : ""}>
          <p className="score text-4xl leading-none">
            {score} <span className="text-base font-normal text-muted">{dict.daily.points}</span>
          </p>
          <p className="mb-5 mt-2 text-sm text-muted">{dict.daily.moves(run.count.toLocaleString(dict.locale))}</p>
        </div>
      )}
      {children}
    </div>
  );
}
