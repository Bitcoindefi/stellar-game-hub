"use client";

import { useState, useSyncExternalStore } from "react";
import { useT } from "@/components/i18n/I18nProvider";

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

export function PassportLink({ address }: { address: string }) {
  const t = useT().passport;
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
        setError(t.errors[data.error ?? data.reason ?? ""] ?? t.fallbackError);
      }
    } catch {
      setError(t.errors.passport_unreachable);
    } finally {
      setState("idle");
    }
  };

  return (
    <section className="panel p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="heading text-base">Stellar Passport</h2>
        {linked && <span className="rounded-[4px] bg-ok/15 px-2 py-0.5 text-xs font-medium text-ok">{t.verified}</span>}
      </div>

      {linked ? (
        <div className="mt-4 flex items-center gap-3">
          {linked.avatarUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={linked.avatarUrl} alt="" width={40} height={40} className="h-10 w-10 rounded-full" />
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{linked.displayName ?? linked.githubUsername}</p>
            <p className="truncate text-xs text-muted">
              {[
                `@${linked.githubUsername}`,
                linked.roleTitle,
                linked.scfTier && `SCF ${linked.scfTier}`,
                linked.projects !== null && t.projects(linked.projects),
              ]
                .filter(Boolean)
                .join(", ")}
            </p>
          </div>
          <button type="button" onClick={() => write(address, null)} className="btn btn-get">
            {t.unlink}
          </button>
        </div>
      ) : (
        <>
          <p className="mt-1.5 max-w-[60ch] text-sm text-muted">{t.intro}</p>
          <form
            className="mt-4 max-w-md"
            onSubmit={(e) => {
              e.preventDefault();
              if (username.trim()) verify();
            }}
          >
            <label className="field-label" htmlFor="sgh-passport-user">
              {t.placeholder}
            </label>
            <div className="flex gap-2">
            <input
              id="sgh-passport-user"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              maxLength={39}
              autoCapitalize="none"
              autoCorrect="off"
              className="input min-w-0 flex-1"
            />
            <button type="submit" disabled={state === "checking" || !username.trim()} className="btn btn-secondary h-11 shrink-0">
              {state === "checking" ? t.verifying : t.link}
            </button>
            </div>
          </form>
          {error && (
            <p role="alert" className="mt-3 text-sm text-danger">
              {error}
            </p>
          )}
          <a href="https://stellarpassport.xyz" target="_blank" rel="noreferrer" className="link mt-4 inline-block text-sm">
            {t.create}
          </a>
        </>
      )}
    </section>
  );
}
