"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { ArcadeError, getArcade, type Arcade, type ArcadeErrorCode } from "@/lib/stellar/arcade";
import { dailyGame } from "@/lib/daily/game";

/** El código de un error del arcade; lo inesperado se anota en la consola y cuenta como falla genérica. */
export function errorCode(e: unknown): ArcadeErrorCode {
  if (e instanceof ArcadeError) {
    console.info(e.message);
    return e.code;
  }
  console.error(e);
  return "failed";
}

export type Query<T> = { data: T | null; error: ArcadeErrorCode | null; loading: boolean; reload: () => void };

/**
 * Lee algo del contrato del juego del día. `key` dice qué se lee: al cambiar se
 * vuelve a leer, y null quiere decir que todavía no hay nada que leer.
 */
export function useArcadeQuery<T>(key: string | null, load: (arcade: Arcade, rules: string) => Promise<T>): Query<T> {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; data: T | null; error: ArcadeErrorCode | null } | null>(null);
  const full = key === null ? null : `${key}|${attempt}`;

  useEffect(() => {
    if (full === null || !dailyGame) return;
    const { id } = dailyGame;
    let stale = false;
    (async () => {
      const arcade = await getArcade();
      const rules = arcade?.rulesOf(id);
      if (!arcade || !rules) throw new ArcadeError("failed", "sin contrato");
      return load(arcade, rules);
    })()
      .then((data) => !stale && setResult({ key: full, data, error: null }))
      .catch((e) => !stale && setResult({ key: full, data: null, error: errorCode(e) }));
    return () => {
      stale = true;
    };
    // `load` se arma en cada render; lo que decide si hay que releer es la clave.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [full]);

  const current = result?.key === full ? result : null;
  return {
    data: current?.data ?? null,
    error: current?.error ?? null,
    loading: full !== null && current === null,
    reload: useCallback(() => setAttempt((n) => n + 1), []),
  };
}

function subscribeSecond(cb: () => void) {
  const id = setInterval(cb, 1000);
  return () => clearInterval(id);
}
const thisSecond = () => Math.floor(Date.now() / 1000) * 1000;

/** La hora, de a un segundo. null en el servidor: ahí no hay cuenta regresiva que mostrar. */
export function useNow(): number | null {
  return useSyncExternalStore<number | null>(subscribeSecond, thisSecond, () => null);
}
