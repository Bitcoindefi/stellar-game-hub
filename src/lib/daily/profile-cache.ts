"use client";

import { useSyncExternalStore } from "react";
import type { Profile } from "@/lib/stellar/arcade";

/**
 * El último perfil del Desafío diario que se leyó del contrato, por cuenta.
 * Descubrir muestra la racha con esto, sin cargar el SDK de Stellar en la
 * portada. Lo actualizan las pantallas que sí leen el contrato.
 */
const KEY = "sgh:desafio:perfil:v1";
const EVENT = "sgh:desafio:perfil";

type Cached = { player: string; profile: Profile };

let cacheRaw: string | null = null;
let cache: Cached | null = null;

function read(): Cached | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw !== cacheRaw) {
      cacheRaw = raw;
      cache = raw ? (JSON.parse(raw) as Cached) : null;
    }
  } catch {
    cache = null;
  }
  return cache;
}

export function rememberProfile(player: string, profile: Profile | null) {
  if (!profile) return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ player, profile }));
    window.dispatchEvent(new Event(EVENT));
  } catch {
    // Sin storage no hay racha en la portada; el resto anda igual.
  }
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

export function useCachedProfile(player: string | null): Profile | null {
  const cached = useSyncExternalStore(subscribe, read, () => null);
  return cached && cached.player === player ? cached.profile : null;
}
