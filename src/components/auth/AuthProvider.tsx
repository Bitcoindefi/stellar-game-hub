"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useT } from "@/components/i18n/I18nProvider";
import type { Dictionary } from "@/lib/i18n";
import { FAKE_ARCADE } from "@/lib/stellar/arcade";
import { HubError } from "@/lib/stellar/errors";
import { connectWithWalletKit, disconnectWalletKit, signWithWalletKit } from "@/lib/stellar/wallet-kit";
import { connectCosmosWallet, signWithCosmos } from "@/lib/stellar/cosmos-wallet";
import { writePassportLink } from "@/lib/passport/link";
import { provePassport } from "@/lib/passport/login";
import {
  createPasskeyAccount,
  loginWithPasskey,
  logoutPasskey,
  restorePasskeySession,
} from "@/lib/stellar/passkey";

/**
 * Sesión del jugador. Tres formas de entrar, un solo perfil:
 *  - wallet: cualquier wallet de Stellar vía Stellar Wallets Kit (G...)
 *  - cosmos: la Cosmos Pay Wallet, extensión o versión web (G...)
 *  - passkey: smart account con huella o PIN, sin extensión (C...)
 * Con Stellar Passport se entra por una de las dos primeras: el jugador firma con
 * la wallet que figura en su perfil, y el perfil queda vinculado a esa cuenta.
 * Sin sesión se juega igual como invitado; el progreso queda en "guest".
 */

export type Session =
  /** `demo`: el jugador inventado del arcade falso. No hay ninguna cuenta detrás. */
  | { kind: "wallet"; address: string; demo?: true }
  | { kind: "cosmos"; address: string }
  | { kind: "passkey"; address: string };

type Profile = { displayName: string };

type AuthState = {
  session: Session | null;
  /** Clave del progreso: la dirección o "guest". */
  profileId: string;
  /**
   * false hasta que termina de restaurarse la sesión guardada. Lo que se anota
   * una sola vez (una partida) espera a esto, para no anotarlo como invitado.
   */
  ready: boolean;
  profile: Profile;
  busy: boolean;
  error: string | null;
  connectWallet: () => Promise<boolean>;
  connectCosmos: () => Promise<boolean>;
  /**
   * Entra con la wallet del perfil de Passport de ese usuario de GitHub. null si
   * el hub no tiene la key de Passport.
   */
  connectPassport: ((username: string, via: "wallet" | "cosmos") => Promise<boolean>) | null;
  createPasskey: (name: string) => Promise<boolean>;
  loginPasskey: () => Promise<boolean>;
  /** Entra con un jugador inventado. null si no está el arcade falso, o sea, siempre en producción. */
  startDemo: (() => void) | null;
  disconnect: () => Promise<void>;
  setDisplayName: (name: string) => void;
  clearError: () => void;
};

const SESSION_KEY = "sgh:session:v1";
/** Tiene la forma de una dirección de Stellar, y se nota que no es de nadie. */
const DEMO_ADDRESS = `G${"DEMO".repeat(14).slice(0, 55)}`;
const profileKey = (id: string) => `sgh:profile:${id}`;

const AuthContext = createContext<AuthState | null>(null);

function readJson<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage bloqueado: la sesión dura lo que dure la pestaña.
  }
}

/** El mensaje que ve el jugador, en su idioma. Nunca el texto crudo de una librería. */
function errorMessage(e: unknown, t: Dictionary["auth"], passport: Dictionary["passport"]) {
  if (e instanceof HubError) return t.errors[e.code] ?? passport.errors[e.code] ?? t.errorGeneric;
  const msg = e instanceof Error ? e.message : String(e);
  if (/not ?allowed|cancel|abort|reject|denied/i.test(msg)) return t.errorCancelled;
  return t.errorGeneric;
}

/** `passport`: si el servidor tiene la key de Stellar Passport. */
export function AuthProvider({ passport = false, children }: Readonly<{ passport?: boolean; children: React.ReactNode }>) {
  const {
    auth: t,
    passport: passportText,
    daily: { demoName },
  } = useT();
  const [session, setSession] = useState<Session | null>(null);
  // null = el jugador no eligió nombre: se muestra uno por defecto en su idioma.
  const [savedName, setSavedName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  const profileId = session?.address ?? "guest";

  const adopt = useCallback((next: Session | null) => {
    setSession(next);
    writeJson(SESSION_KEY, next);
    const id = next?.address ?? "guest";
    setSavedName(readJson<Profile>(profileKey(id))?.displayName ?? null);
  }, []);

  const defaultName = session ? t.playerName(session.address.slice(-4)) : t.guestName;
  const profile = useMemo<Profile>(() => ({ displayName: savedName ?? defaultName }), [savedName, defaultName]);

  // Restaurar al cargar. Para passkey se confirma contra el kit (que verifica
  // la smart account on-chain); si no hay sesión válida, se vuelve a invitado.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const saved = readJson<Session>(SESSION_KEY);
      if (saved) {
        let restored: Session | null = saved;
        if (saved.kind === "passkey") {
          const contractId = await restorePasskeySession().catch(() => null);
          restored = contractId ? { kind: "passkey", address: contractId } : null;
        }
        if (!cancelled) adopt(restored);
      }
      if (!cancelled) setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [adopt]);

  /** Corre un intento de login. Devuelve true si quedó una sesión abierta. */
  const run = useCallback(async (fn: () => Promise<Session>) => {
    setBusy(true);
    setError(null);
    try {
      adopt(await fn());
      return true;
    } catch (e) {
      setError(errorMessage(e, t, passportText));
      return false;
    } finally {
      setBusy(false);
    }
  }, [adopt, t, passportText]);

  const value = useMemo<AuthState>(
    () => ({
      session,
      profileId,
      ready,
      profile,
      busy,
      error,
      connectWallet: () =>
        run(async () => ({ kind: "wallet", address: await connectWithWalletKit() })),
      connectCosmos: () =>
        run(async () => ({ kind: "cosmos", address: await connectCosmosWallet() })),
      connectPassport: passport
        ? (username, via) =>
            run(async () => {
              const address = via === "wallet" ? await connectWithWalletKit() : await connectCosmosWallet();
              try {
                const linked = await provePassport(username, address, (tx) =>
                  via === "wallet" ? signWithWalletKit(tx, address) : signWithCosmos(tx, address),
                );
                writePassportLink(address, linked);
                const name = linked.displayName?.trim().slice(0, 32);
                if (name && !readJson<Profile>(profileKey(address))) writeJson(profileKey(address), { displayName: name });
                return { kind: via, address };
              } catch (e) {
                // Sin la prueba no se entra: tampoco queda la wallet conectada.
                if (via === "wallet") await disconnectWalletKit().catch(() => {});
                throw e;
              }
            })
        : null,
      createPasskey: (name) =>
        run(async () => {
          const address = await createPasskeyAccount(name);
          writeJson(profileKey(address), { displayName: name });
          return { kind: "passkey", address };
        }),
      loginPasskey: () =>
        run(async () => ({ kind: "passkey", address: await loginWithPasskey() })),
      startDemo: FAKE_ARCADE
        ? () => {
            // Sin guardar nada: al recargar se olvida, igual que lo que recuerda el arcade falso.
            setSession({ kind: "wallet", address: DEMO_ADDRESS, demo: true });
            setSavedName(demoName);
          }
        : null,
      disconnect: async () => {
        if (session?.kind === "wallet" && !session.demo) await disconnectWalletKit().catch(() => {});
        if (session?.kind === "passkey") await logoutPasskey().catch(() => {});
        adopt(null);
      },
      setDisplayName: (name) => {
        const clean = name.trim().slice(0, 32);
        setSavedName(clean || null);
        writeJson(profileKey(profileId), clean ? { displayName: clean } : null);
      },
      clearError: () => setError(null),
    }),
    [session, profileId, ready, profile, busy, error, run, adopt, demoName, passport],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth tiene que usarse dentro de <AuthProvider>");
  return ctx;
}
