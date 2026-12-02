"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useAuth } from "./AuthProvider";
import { shortAddress } from "@/lib/stellar/config";
import { passkeysSupported } from "@/lib/stellar/passkey";
import { preloadCosmos } from "@/lib/stellar/cosmos-wallet";

/** Marca genérica para el botón de Cosmos (no usa el logo de CosmosPay). */
function CosmosMark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true" className="shrink-0">
      <circle cx="14" cy="14" r="13" fill="#1d1d23" stroke="#2c2c35" />
      <circle cx="14" cy="14" r="4.5" fill="#fdda24" />
      <ellipse cx="14" cy="14" rx="10" ry="4" fill="none" stroke="#f6f5f1" strokeWidth="1.4" transform="rotate(35 14 14)" />
    </svg>
  );
}

export function ConnectButton() {
  const { session, profile, busy } = useAuth();
  const [open, setOpen] = useState(false);

  if (session) {
    return (
      <Link
        href="/profile"
        className="flex items-center gap-2 rounded-full bg-surface-2 py-1.5 pl-1.5 pr-3 text-sm font-semibold hover:bg-surface-3"
      >
        <Avatar seed={session.address} />
        <span className="hidden max-w-32 truncate sm:inline">{profile.displayName}</span>
        <span className="text-xs text-muted">{shortAddress(session.address)}</span>
      </Link>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={busy}
        className="rounded-lg bg-accent px-4 py-2 text-sm font-bold text-accent-ink hover:brightness-95 disabled:opacity-60"
      >
        {busy ? "Conectando…" : "Entrar"}
      </button>
      <SignInDialog open={open} onOpenChange={setOpen} />
    </>
  );
}

export function Avatar({ seed, size = 28 }: { seed: string; size?: number }) {
  // Color estable por dirección, sin depender de servicios externos.
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) % 360;
  return (
    <span
      aria-hidden="true"
      className="inline-block shrink-0 rounded-full"
      style={{
        width: size,
        height: size,
        background: `conic-gradient(from ${h}deg, hsl(${h} 80% 60%), #fdda24, hsl(${(h + 120) % 360} 70% 45%), hsl(${h} 80% 60%))`,
      }}
    />
  );
}

const noopSubscribe = () => () => {};

function SignInDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { connectWallet, connectCosmos, createPasskey, loginPasskey, busy, error, clearError } = useAuth();
  const [name, setName] = useState("");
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

  return (
    <dialog
      ref={ref}
      onClose={close}
      onClick={(e) => e.target === ref.current && close()}
      className="m-auto w-[min(440px,calc(100vw-32px))] rounded-(--radius-panel) border border-line bg-surface p-0 text-text"
    >
      <div className="p-6">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 className="heading text-2xl">Entrá al hub</h2>
            <p className="mt-1 text-sm text-muted">
              Tu perfil, tus logros y tus récords quedan atados a tu cuenta de Stellar (testnet).
            </p>
          </div>
          <button type="button" onClick={close} aria-label="Cerrar" className="-mr-2 -mt-2 grid h-10 w-10 shrink-0 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-text">
            ✕
          </button>
        </div>

        <section className="rounded-xl border border-line bg-surface-2 p-4">
          <h3 className="text-sm font-bold">Con passkey</h3>
          <p className="mt-1 text-xs text-muted">Sin extensiones: usás la huella, la cara o el PIN de tu dispositivo.</p>
          {canPasskey ? (
            <form
              className="mt-3 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (name.trim()) attempt(() => createPasskey(name.trim()));
              }}
            >
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Tu nombre de jugador"
                maxLength={32}
                aria-label="Tu nombre de jugador"
                className="min-w-0 flex-1 rounded-lg border border-line bg-bg px-3 py-2.5 text-base outline-none focus:border-accent"
              />
              <button type="submit" disabled={busy || !name.trim()} className="rounded-lg bg-accent px-4 py-2.5 text-sm font-bold text-accent-ink disabled:opacity-50">
                Crear cuenta
              </button>
            </form>
          ) : (
            <p className="mt-3 text-xs text-danger">Este navegador no soporta passkeys.</p>
          )}
          {canPasskey && (
            <button type="button" onClick={() => attempt(loginPasskey)} disabled={busy} className="mt-3 text-sm font-semibold text-accent underline-offset-4 hover:underline disabled:opacity-50">
              Ya tengo una passkey
            </button>
          )}
        </section>

        <div className="my-4 flex items-center gap-3 text-xs text-faint">
          <span className="h-px flex-1 bg-line" /> o <span className="h-px flex-1 bg-line" />
        </div>

        <button
          type="button"
          onClick={async () => {
            // El modal del kit se monta fuera de este <dialog>; con el diálogo
            // abierto quedaría inerte, así que se cierra primero y se reabre
            // sólo si la conexión falla, para mostrar por qué.
            onOpenChange(false);
            if (!(await connectWallet())) onOpenChange(true);
          }}
          disabled={busy}
          className="w-full rounded-xl border border-line bg-surface-2 px-4 py-3 text-left hover:bg-surface-3 disabled:opacity-50"
        >
          <span className="block text-sm font-bold">Con una wallet de Stellar</span>
          <span className="block text-xs text-muted">Varial (ex Freighter), xBull, LOBSTR, Albedo, Hana y más.</span>
        </button>

        <button
          type="button"
          onClick={() => attempt(connectCosmos)}
          disabled={busy}
          className="mt-2 flex w-full items-center gap-3 rounded-xl border border-line bg-surface-2 px-4 py-3 text-left hover:bg-surface-3 disabled:opacity-50"
        >
          <CosmosMark />
          <span>
            <span className="block text-sm font-bold">Con Cosmos Pay Wallet</span>
            <span className="block text-xs text-muted">Extensión o versión web: si no la tenés, se abre en una ventana.</span>
          </span>
        </button>

        {busy && <p className="mt-4 text-sm text-muted">Esperando confirmación…</p>}
        {error && <p role="alert" className="mt-4 rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}
      </div>
    </dialog>
  );
}
