"use client";

import { useState, useSyncExternalStore } from "react";

/**
 * Tarjeta para vincular el perfil de Stellar Passport del jugador. El servidor
 * verifica que la dirección de Stellar del perfil sea la misma con la que el
 * jugador entró; el vínculo queda guardado en este navegador.
 */

type PassportProfile = {
  githubUsername: string;
  displayName: string | null;
  avatarUrl: string | null;
  roleTitle: string | null;
  scfTier: string | null;
  bio: string | null;
  projects: number | null;
};

type Linked = PassportProfile & { verifiedAt: number };

const key = (address: string) => `sgh:passport:${address}`;
const EVENT = "sgh:passport-changed";

let cacheKey = "";
let cacheRaw: string | null = null;
let cacheVal: Linked | null = null;

function read(address: string): Linked | null {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(key(address));
  } catch {
    return null;
  }
  if (key(address) === cacheKey && raw === cacheRaw) return cacheVal;
  cacheKey = key(address);
  cacheRaw = raw;
  try {
    cacheVal = raw ? (JSON.parse(raw) as Linked) : null;
  } catch {
    cacheVal = null;
  }
  return cacheVal;
}

function write(address: string, value: Linked | null) {
  try {
    if (value) window.localStorage.setItem(key(address), JSON.stringify(value));
    else window.localStorage.removeItem(key(address));
  } catch {
    // Storage bloqueado: el vínculo no persiste, pero la verificación ya se hizo.
  }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
}

const MESSAGES: Record<string, string> = {
  not_configured: "La vinculación con Passport todavía no está habilitada en este hub.",
  not_found: "No hay un perfil de Passport con ese usuario de GitHub.",
  invalid_username: "Ese no es un usuario de GitHub válido.",
  address_mismatch: "Ese perfil de Passport tiene otra dirección de Stellar. Entrá al hub con la misma cuenta que usás en Passport.",
  no_address: "Ese perfil de Passport no tiene una dirección de Stellar cargada.",
  passport_unreachable: "Passport no responde. Probá de nuevo en un rato.",
  passport_error: "Passport devolvió un error. Probá de nuevo en un rato.",
};

export function PassportLink({ address }: { address: string }) {
  const linked = useSyncExternalStore(subscribe, () => read(address), () => null);
  const [username, setUsername] = useState("");
  const [state, setState] = useState<"idle" | "checking">("idle");
  const [error, setError] = useState<string | null>(null);

  const verify = async () => {
    setState("checking");
    setError(null);
    try {
      const res = await fetch(
        `/api/passport/${encodeURIComponent(username.trim())}?address=${encodeURIComponent(address)}`,
      );
      const data = (await res.json()) as { verified?: boolean; reason?: string; error?: string; profile?: PassportProfile };
      if (data.verified && data.profile) {
        write(address, { ...data.profile, verifiedAt: Date.now() });
        setUsername("");
      } else {
        setError(MESSAGES[data.error ?? data.reason ?? ""] ?? "No se pudo verificar el perfil.");
      }
    } catch {
      setError(MESSAGES.passport_unreachable);
    } finally {
      setState("idle");
    }
  };

  return (
    <section className="rounded-2xl border border-line bg-surface p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-extrabold">Stellar Passport</h2>
        {linked && <span className="rounded-full bg-ok/15 px-2.5 py-0.5 text-[11px] font-bold text-ok">Verificado</span>}
      </div>

      {linked ? (
        <div className="mt-4 flex items-center gap-3">
          {linked.avatarUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={linked.avatarUrl} alt="" width={44} height={44} className="h-11 w-11 rounded-full" />
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold">{linked.displayName ?? linked.githubUsername}</p>
            <p className="truncate text-xs text-muted">
              @{linked.githubUsername}
              {linked.roleTitle && ` · ${linked.roleTitle}`}
              {linked.scfTier && ` · SCF ${linked.scfTier}`}
              {linked.projects !== null && ` · ${linked.projects} ${linked.projects === 1 ? "proyecto" : "proyectos"}`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => write(address, null)}
            className="text-xs font-semibold text-muted hover:text-text"
          >
            Desvincular
          </button>
        </div>
      ) : (
        <>
          <p className="mt-1 text-xs text-muted">
            Vinculá tu perfil de builder. Se verifica que tenga la misma dirección de Stellar con la que entraste.
          </p>
          <form
            className="mt-3 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (username.trim()) verify();
            }}
          >
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Tu usuario de GitHub en Passport"
              aria-label="Usuario de GitHub en Stellar Passport"
              maxLength={39}
              className="min-w-0 flex-1 rounded-lg border border-line bg-bg px-3 py-2 text-sm outline-none focus:border-accent"
            />
            <button
              type="submit"
              disabled={state === "checking" || !username.trim()}
              className="rounded-lg bg-accent px-3 py-2 text-sm font-bold text-accent-ink disabled:opacity-50"
            >
              {state === "checking" ? "Verificando…" : "Vincular"}
            </button>
          </form>
          {error && <p role="alert" className="mt-3 text-xs text-danger">{error}</p>}
          <a
            href="https://stellarpassport.xyz"
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-block text-xs font-semibold text-accent hover:underline"
          >
            ¿No tenés Passport? Crealo acá
          </a>
        </>
      )}
    </section>
  );
}
