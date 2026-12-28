"use client";

import type { PassportProfile } from "./profile";

/** El perfil de Passport vinculado a cada cuenta, guardado en este navegador. */
export type LinkedPassport = PassportProfile & { verifiedAt: number };

const key = (address: string) => `sgh:passport:${address}`;
const EVENT = "sgh:passport-changed";

let cacheKey = "";
let cacheRaw: string | null = null;
let cacheVal: LinkedPassport | null = null;

export function readPassportLink(address: string): LinkedPassport | null {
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
    cacheVal = raw ? (JSON.parse(raw) as LinkedPassport) : null;
  } catch {
    cacheVal = null;
  }
  return cacheVal;
}

export function writePassportLink(address: string, profile: PassportProfile | null) {
  try {
    if (profile) window.localStorage.setItem(key(address), JSON.stringify({ ...profile, verifiedAt: Date.now() }));
    else window.localStorage.removeItem(key(address));
  } catch {
    // Storage bloqueado: el vínculo no persiste, pero la verificación ya se hizo.
  }
  window.dispatchEvent(new Event(EVENT));
}

export function subscribePassportLink(cb: () => void) {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
}
