"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { ArcadeError, getArcade, type Arcade, type ArcadeErrorCode, type Signer } from "@/lib/stellar/arcade";
import { dealBoard, type Board } from "@/lib/daily/board";
import { useDailyGame } from "./DailyGame";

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
  const id = useDailyGame()?.id;
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; data: T | null; error: ArcadeErrorCode | null } | null>(null);
  const full = key === null || id === undefined ? null : `${id}|${key}|${attempt}`;

  useEffect(() => {
    if (full === null || id === undefined) return;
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

export type BoardQuery = {
  board: Board | null;
  step: "reading" | "opening" | "ready" | "error";
  code: ArcadeErrorCode | null;
  /** Vuelve a pedirlo. Con una wallet, ella paga por abrir el día. */
  deal: (payer?: Signer) => void;
};

/** El tablero de hoy de una cuenta. Si nadie jugó todavía, abre el día. */
export function useBoard(player: string | null): BoardQuery {
  const id = useDailyGame()?.id;
  const [request, setRequest] = useState<{ n: number; payer?: Signer }>({ n: 0 });
  const [result, setResult] = useState<{ key: string; step: BoardQuery["step"]; board: Board | null; code: ArcadeErrorCode | null } | null>(null);
  const key = player && id && `${id}|${player}|${request.n}`;

  useEffect(() => {
    if (!key || !player || !id) return;
    let stale = false;
    const show = (step: BoardQuery["step"], board: Board | null, code: ArcadeErrorCode | null) => {
      if (!stale) setResult({ key, step, board, code });
    };
    dealBoard(id, player, { payer: request.payer, onOpening: () => show("opening", null, null) })
      .then((board) => show("ready", board, null))
      .catch((e) => show("error", null, errorCode(e)));
    return () => {
      stale = true;
    };
  }, [key, id, player, request.payer]);

  const current = result?.key === key ? result : null;
  return {
    board: current?.board ?? null,
    step: current?.step ?? "reading",
    code: current?.code ?? null,
    deal: useCallback((payer?: Signer) => setRequest((r) => ({ n: r.n + 1, payer })), []),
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
