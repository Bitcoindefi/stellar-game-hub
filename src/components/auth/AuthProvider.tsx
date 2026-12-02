"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { connectWithWalletKit, disconnectWalletKit } from "@/lib/stellar/wallet-kit";
import { connectCosmosWallet } from "@/lib/stellar/cosmos-wallet";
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
 * Sin sesión se juega igual como invitado; el progreso queda en "guest".
 */

export type Session =
  | { kind: "wallet"; address: string }
  | { kind: "cosmos"; address: string }
  | { kind: "passkey"; address: string };

export const SESSION_LABEL: Record<Session["kind"], string> = {
  wallet: "Wallet de Stellar",
  cosmos: "Cosmos Pay Wallet",
  passkey: "Smart account con passkey",
};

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
  createPasskey: (name: string) => Promise<boolean>;
  loginPasskey: () => Promise<boolean>;
  disconnect: () => Promise<void>;
  setDisplayName: (name: string) => void;
  clearError: () => void;
};

const SESSION_KEY = "sgh:session:v1";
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

function errorMessage(e: unknown) {
  const msg = e instanceof Error ? e.message : String(e);
  if (/not ?allowed|cancel|abort|reject|denied/i.test(msg)) return "Cancelaste la operación.";
  return msg || "Algo salió mal. Probá de nuevo.";
}

const defaultName = (s: Session | null) =>
  s ? `Jugador ${s.address.slice(-4)}` : "Invitado";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile>({ displayName: "Invitado" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  const profileId = session?.address ?? "guest";

  const adopt = useCallback((next: Session | null) => {
    setSession(next);
    writeJson(SESSION_KEY, next);
    const id = next?.address ?? "guest";
    setProfile(readJson<Profile>(profileKey(id)) ?? { displayName: defaultName(next) });
  }, []);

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
      setError(errorMessage(e));
      return false;
    } finally {
      setBusy(false);
    }
  }, [adopt]);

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
      createPasskey: (name) =>
        run(async () => {
          const address = await createPasskeyAccount(name);
          writeJson(profileKey(address), { displayName: name });
          return { kind: "passkey", address };
        }),
      loginPasskey: () =>
        run(async () => ({ kind: "passkey", address: await loginWithPasskey() })),
      disconnect: async () => {
        if (session?.kind === "wallet") await disconnectWalletKit().catch(() => {});
        if (session?.kind === "passkey") await logoutPasskey().catch(() => {});
        adopt(null);
      },
      setDisplayName: (name) => {
        const next = { displayName: name.trim().slice(0, 32) || defaultName(session) };
        setProfile(next);
        writeJson(profileKey(profileId), next);
      },
      clearError: () => setError(null),
    }),
    [session, profileId, ready, profile, busy, error, run, adopt],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth tiene que usarse dentro de <AuthProvider>");
  return ctx;
}
