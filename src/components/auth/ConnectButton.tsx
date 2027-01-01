"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { useT } from "@/components/i18n/I18nProvider";
import { Link } from "@/components/i18n/Link";
import { DemoPlayer } from "@/components/daily/Simulated";
import { useAuth } from "./AuthProvider";
import { shortAddress } from "@/lib/stellar/config";
import { passkeysSupported } from "@/lib/stellar/passkey";
import { preloadCosmos } from "@/lib/stellar/cosmos-wallet";

/** Marca genérica para el botón de Cosmos (no usa el logo de CosmosPay). */
function CosmosMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 28 28" aria-hidden="true" className="shrink-0">
      <circle cx="14" cy="14" r="4.5" fill="var(--accent)" />
      <ellipse cx="14" cy="14" rx="11" ry="4.5" fill="none" stroke="currentColor" strokeWidth="1.6" transform="rotate(35 14 14)" />
    </svg>
  );
}

function WalletMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
      <path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18v3" />
      <rect x="4" y="8" width="16" height="11" rx="2" />
      <path d="M16 13.5h.01" />
    </svg>
  );
}

function PassportMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
      <rect x="5" y="3" width="14" height="18" rx="2" />
      <circle cx="12" cy="10.5" r="3" />
      <path d="M9 17h6" />
    </svg>
  );
}

/** `block`: el botón ocupa todo el ancho. El diálogo que abre va al lado en el DOM, así que no alcanza con estirar a los hijos del contenedor. */
export function ConnectButton({ primary = false, block = false }: { primary?: boolean; block?: boolean } = {}) {
  const { session, profile, busy } = useAuth();
  const t = useT();
  const [open, setOpen] = useState(false);

  if (session) {
    return (
      <Link href="/profile" className="btn btn-ghost gap-2 px-2" title={shortAddress(session.address)}>
        <Avatar seed={session.address} />
        <span className="hidden max-w-32 truncate text-text sm:inline">{profile.displayName}</span>
      </Link>
    );
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} disabled={busy} className={`btn ${primary ? "btn-primary btn-lg" : "btn-secondary"} ${block ? "btn-block" : ""}`}>
        {busy ? t.auth.connecting : t.auth.signIn}
      </button>
      <SignInDialog open={open} onOpenChange={setOpen} />
    </>
  );
}

/**
 * La tarjeta del jugador: un redondel con agujeros que salen de su dirección,
 * siempre los mismos para la misma cuenta y sin depender de ningún servicio.
 */
export function Avatar({ seed, size = 32 }: { seed: string; size?: number }) {
  let h = 7;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  // Nueve lugares y uno siempre lleno, para que ninguna tarjeta quede lisa.
  const gold = h % 9;
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 32 32" className="shrink-0">
      <circle cx="16" cy="16" r="16" fill="var(--canto)" />
      {Array.from({ length: 9 }, (_, i) => (
        <circle key={i} cx={9 + (i % 3) * 7} cy={9 + Math.floor(i / 3) * 7} r={i === gold || (h >>> (i + 5)) & 1 ? 2.8 : 0.9} fill={i === gold ? "#fdda24" : "var(--line-strong)"} />
      ))}
    </svg>
  );
}

const noopSubscribe = () => () => {};

function SignInDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { connectWallet, connectCosmos, connectPassport, createPasskey, loginPasskey, startDemo, busy, error, clearError } = useAuth();
  const t = useT();
  const [name, setName] = useState("");
  // Puede haber dos en la misma página: el de la barra y el del perfil.
  const nameId = useId();
  const passportId = useId();
  const [passportOpen, setPassportOpen] = useState(false);
  const [passportUser, setPassportUser] = useState("");
  const canPasskey = useSyncExternalStore(noopSubscribe, passkeysSupported, () => false);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      // La wallet web de Cosmos abre una ventana: con el SDK ya cargado, el
      // clic la abre en el acto y el navegador no la toma como popup suelto.
      preloadCosmos().catch(() => {});
    }
    if (!open && d.open) d.close();
  }, [open]);

  const close = () => {
    clearError();
    onOpenChange(false);
  };

  // Si el login sale bien el diálogo se cierra; si falla, queda abierto con el error.
  const attempt = async (fn: () => Promise<boolean>) => {
    if (await fn()) onOpenChange(false);
  };

  /**
   * Los modales de las wallets se montan fuera de este <dialog>; con el diálogo
   * abierto quedarían inertes, así que se cierra primero y se reabre sólo si la
   * conexión falla, para mostrar por qué.
   */
  const attemptOutside = async (fn: () => Promise<boolean>) => {
    onOpenChange(false);
    if (!(await fn())) onOpenChange(true);
  };

  const githubUser = passportUser.trim().replace(/^@/, "");

  return (
    <dialog
      ref={ref}
      onClose={close}
      onClick={(e) => e.target === ref.current && close()}
      className="m-auto w-[min(420px,calc(100vw-32px))] rounded-(--radius-panel) bg-bg p-0 text-text"
    >
      <div className="p-6">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 className="heading text-2xl">{t.auth.dialogTitle}</h2>
            <p className="mt-1.5 text-sm text-muted">{t.auth.dialogBody}</p>
          </div>
          <button type="button" onClick={close} aria-label={t.common.close} className="btn btn-ghost btn-sm btn-icon -mr-2 -mt-1 shrink-0">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        {startDemo && (
          <div className="mb-5 border-b border-line pb-5">
            <DemoPlayer />
            <p className="mt-2 text-[0.8125rem] text-muted">{t.daily.demoRealNote}</p>
          </div>
        )}

        <section>
          <h3 className="heading text-base">{t.auth.passkeyTitle}</h3>
          <p className="mt-1 text-sm text-muted">{t.auth.passkeyBody}</p>
          {canPasskey ? (
            <>
              <form
                className="mt-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (name.trim()) attempt(() => createPasskey(name.trim()));
                }}
              >
                <label className="field-label" htmlFor={nameId}>
                  {t.auth.namePlaceholder}
                </label>
                <input
                  id={nameId}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={32}
                  autoComplete="nickname"
                  className="input"
                />
                <button type="submit" disabled={busy || !name.trim()} className="btn btn-primary btn-lg btn-block mt-3">
                  {t.auth.create}
                </button>
              </form>
              <button type="button" onClick={() => attempt(loginPasskey)} disabled={busy} className="btn btn-secondary btn-lg btn-block mt-2">
                {t.auth.havePasskey}
              </button>
            </>
          ) : (
            <p className="mt-3 text-sm text-danger">{t.auth.noPasskeySupport}</p>
          )}
        </section>

        <div className="my-5 flex items-center gap-3 text-sm text-faint">
          <span className="h-px flex-1 bg-line" /> {t.auth.or} <span className="h-px flex-1 bg-line" />
        </div>

        <div className="flex flex-col gap-2">
          <ProviderButton
            icon={<WalletMark />}
            title={t.auth.walletTitle}
            body={t.auth.walletBody}
            disabled={busy}
            onClick={() => attemptOutside(connectWallet)}
          />
          <ProviderButton
            icon={<CosmosMark />}
            title={t.auth.cosmosTitle}
            body={t.auth.cosmosBody}
            disabled={busy}
            onClick={() => attempt(connectCosmos)}
          />
          {connectPassport && (
            <ProviderButton
              icon={<PassportMark />}
              title={t.auth.passportTitle}
              body={t.auth.passportBody}
              disabled={busy}
              expanded={passportOpen}
              controls={`${passportId}-form`}
              onClick={() => setPassportOpen(!passportOpen)}
            />
          )}
          {connectPassport && passportOpen && (
            <form
              id={`${passportId}-form`}
              className="px-4 pb-1 pt-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (githubUser) void attemptOutside(() => connectPassport(githubUser, "wallet"));
              }}
            >
              <p className="text-sm text-muted">{t.auth.passportHow}</p>
              <label className="field-label mt-3" htmlFor={passportId}>
                {t.passport.placeholder}
              </label>
              <input
                id={passportId}
                value={passportUser}
                onChange={(e) => setPassportUser(e.target.value)}
                maxLength={40}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                autoComplete="off"
                className="input"
              />
              <button type="submit" disabled={busy || !githubUser} className="btn btn-primary btn-lg btn-block mt-3">
                {t.auth.passportWallet}
              </button>
              <button
                type="button"
                disabled={busy || !githubUser}
                onClick={() => attempt(() => connectPassport(githubUser, "cosmos"))}
                className="btn btn-secondary btn-lg btn-block mt-2"
              >
                {t.auth.passportCosmos}
              </button>
              <a href="https://stellarpassport.xyz" target="_blank" rel="noreferrer" className="link mt-3 inline-block text-sm">
                {t.passport.create}
              </a>
            </form>
          )}
        </div>

        {busy && <p className="mt-4 text-sm text-muted">{t.auth.waiting}</p>}
        {error && (
          <p role="alert" className="mt-4 rounded-(--radius-control) bg-surface-2 px-3 py-2.5 text-sm font-semibold text-danger">
            {error}
          </p>
        )}
      </div>
    </dialog>
  );
}

function ProviderButton({
  icon,
  title,
  body,
  disabled,
  expanded,
  controls,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  body: string;
  disabled: boolean;
  /** Sólo para los que abren un formulario abajo. */
  expanded?: boolean;
  controls?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-expanded={expanded}
      aria-controls={expanded ? controls : undefined}
      className="flex w-full items-center gap-3 rounded-(--radius-screen) bg-surface px-4 py-3 text-left hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-40"
    >
      {icon}
      <span className="min-w-0">
        <span className="block text-[0.9375rem] font-semibold">{title}</span>
        <span className="mt-0.5 block text-[0.8125rem] text-muted">{body}</span>
      </span>
    </button>
  );
}
