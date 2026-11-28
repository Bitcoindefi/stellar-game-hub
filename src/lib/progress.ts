"use client";

import { useSyncExternalStore } from "react";

/**
 * Progreso del jugador: partidas, mejor puntaje y logros por juego.
 *
 * En el v1 vive en localStorage, separado por perfil (la dirección de la
 * wallet o "guest"). Es la misma forma de datos que en la fase 2 va a ir a un
 * contrato de Soroban, así que la UI no tiene que cambiar.
 */

export type GameProgress = {
  plays: number;
  bestScore: number;
  lastPlayedAt: number;
  achievements: Record<string, number>;
};

export type PlayerProgress = Record<string, GameProgress>;

const KEY = "sgh:progress:v1";
const EVENT = "sgh:progress-changed";
const EMPTY: PlayerProgress = {};

type Store = Record<string, PlayerProgress>;

let cacheRaw: string | null = null;
let cacheStore: Store = {};

function readStore(): Store {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(KEY);
  } catch {
    return cacheStore;
  }
  if (raw === cacheRaw) return cacheStore;
  cacheRaw = raw;
  try {
    cacheStore = raw ? (JSON.parse(raw) as Store) : {};
  } catch {
    cacheStore = {};
  }
  return cacheStore;
}

function writeStore(store: Store) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(store));
  } catch {
    // Modo privado o storage bloqueado: el progreso queda sólo en memoria.
    cacheStore = store;
  }
  window.dispatchEvent(new Event(EVENT));
}

function update(profileId: string, gameId: string, fn: (g: GameProgress) => GameProgress) {
  const store = readStore();
  const player = store[profileId] ?? {};
  const current = player[gameId] ?? { plays: 0, bestScore: 0, lastPlayedAt: 0, achievements: {} };
  writeStore({ ...store, [profileId]: { ...player, [gameId]: fn(current) } });
}

export function recordLaunch(profileId: string, gameId: string) {
  update(profileId, gameId, (g) => ({ ...g, plays: g.plays + 1, lastPlayedAt: Date.now() }));
}

/** Devuelve true si el puntaje es un récord nuevo. */
export function recordScore(profileId: string, gameId: string, score: number) {
  const before = readStore()[profileId]?.[gameId]?.bestScore ?? 0;
  if (!Number.isFinite(score) || score <= before) return false;
  update(profileId, gameId, (g) => ({ ...g, bestScore: Math.floor(score) }));
  return true;
}

/** Devuelve true si el logro se desbloqueó ahora (y no antes). */
export function recordAchievement(profileId: string, gameId: string, achievementId: string) {
  if (readStore()[profileId]?.[gameId]?.achievements[achievementId]) return false;
  update(profileId, gameId, (g) => ({
    ...g,
    achievements: { ...g.achievements, [achievementId]: Date.now() },
  }));
  return true;
}

function subscribe(cb: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) cb();
  };
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", onStorage);
  };
}

export function usePlayerProgress(profileId: string): PlayerProgress {
  return useSyncExternalStore(
    subscribe,
    () => readStore()[profileId] ?? EMPTY,
    () => EMPTY,
  );
}
