"use client";

import { useSyncExternalStore } from "react";
import { SEND_EXPIRES_MS, type Receipt, type Submission } from "@/lib/stellar/arcade";
import { verifiableUntil } from "./days";
import { continuesRun } from "./moves";

/**
 * Las partidas del Desafío diario terminadas en este dispositivo. Una partida
 * no se pierde: queda guardada desde que termina hasta que se verifica o vence
 * su día, aunque falle la firma, se corte la red o se cierre la pestaña.
 */
export type StoredRun = Submission & {
  id: string;
  gameId: string;
  /** El contrato para el que se jugó: con otro, el tablero es otro. */
  arcade: string;
  player: string;
  seed: string;
  over: boolean;
  savedAt: number;
  /** `sent`: salió, y no se sabe todavía si se confirmó. */
  state: "saved" | "sent" | "verified";
  hash: string | null;
  /** Cuándo salió, si salió. */
  sentAt: number | null;
  receipt: Receipt | null;
};

export type NewRun = Omit<StoredRun, "id" | "state" | "hash" | "sentAt" | "receipt">;

const KEY = "sgh:desafio:partidas:v1";
const EVENT = "sgh:desafio:partidas";
/**
 * Tope de partidas guardadas. Al pasarse, salen primero las ya verificadas y
 * después las de menor puntaje. Una enviada que no se confirmó no sale nunca:
 * hay una firma puesta en ella.
 */
const MAX_RUNS = 60;
const EMPTY: StoredRun[] = [];

/** Suma una partida. Si es la misma con más jugadas, reemplaza a la anterior; si ya estaba, no hace nada. */
export function withRun(list: StoredRun[], run: NewRun): { list: StoredRun[]; stored: StoredRun } {
  const same = (other: StoredRun) =>
    other.arcade === run.arcade && other.rules === run.rules && other.day === run.day && other.player === run.player && other.seed === run.seed;
  const repeated = list.find((other) => same(other) && other.moves === run.moves && other.count === run.count);
  if (repeated) return { list, stored: repeated };

  const stored: StoredRun = { ...run, id: `${run.day}-${run.savedAt}-${run.count}`, state: "saved", hash: null, sentAt: null, receipt: null };
  const kept = list.filter((other) => !(same(other) && other.state === "saved" && continuesRun(run.gameId, run, other)));
  const next = [stored, ...kept];
  if (next.length > MAX_RUNS) {
    const worst = [...next]
      .filter((r) => r !== stored && r.state !== "sent")
      .sort((a, b) => Number(b.state === "verified") - Number(a.state === "verified") || a.score - b.score)[0];
    return { list: next.filter((r) => r !== worst), stored };
  }
  return { list: next, stored };
}

/**
 * true si un envío ya no puede entrar a la red. Si para entonces tampoco está en
 * el contrato, la partida vuelve a estar para verificar en vez de quedar trabada.
 */
export function sendExpired(run: Pick<StoredRun, "sentAt" | "savedAt">, now: number): boolean {
  return now - (run.sentAt ?? run.savedAt) > SEND_EXPIRES_MS;
}

/** Saca las que ya no se pueden verificar. Las verificadas se quedan hasta la misma hora, para mostrar su resultado. */
export function dropExpired(list: StoredRun[], now: number): StoredRun[] {
  const kept = list.filter((run) => now < verifiableUntil(run.day));
  return kept.length === list.length ? list : kept;
}

/** Lee lo guardado sin confiar en su forma. */
export function parseRuns(raw: string | null): StoredRun[] {
  try {
    const list: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(list)) return [];
    return list.filter(
      (r): r is StoredRun =>
        r && typeof r.id === "string" && typeof r.moves === "string" && typeof r.player === "string" && typeof r.seed === "string" && Number.isInteger(r.day) && Number.isInteger(r.count),
    );
  } catch {
    return [];
  }
}

let cacheRaw: string | null = null;
let cache: StoredRun[] = EMPTY;

function read(): StoredRun[] {
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(KEY);
  } catch {
    return cache;
  }
  if (raw !== cacheRaw) {
    cacheRaw = raw;
    cache = parseRuns(raw);
  }
  return cache;
}

function write(list: StoredRun[]) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // Storage bloqueado: las partidas duran lo que dure la pestaña.
    cache = list;
  }
  window.dispatchEvent(new Event(EVENT));
}

export function saveRun(run: NewRun): StoredRun {
  const { list, stored } = withRun(dropExpired(read(), Date.now()), run);
  write(list);
  return stored;
}

export function updateRun(id: string, change: Partial<Pick<StoredRun, "state" | "hash" | "sentAt" | "receipt">>) {
  write(read().map((run) => (run.id === id ? { ...run, ...change } : run)));
}

function subscribe(cb: () => void) {
  const onStorage = (e: StorageEvent) => e.key === KEY && cb();
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", onStorage);
  };
}

/** Todas las partidas guardadas en este dispositivo. */
export function useStoredRuns(): StoredRun[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}
