import { useSyncExternalStore } from "react";

const REDUCED = "(prefers-reduced-motion: reduce), (prefers-reduced-data: reduce)";
/** Quien tiene el movimiento apagado en su sistema y pidió ver los videos igual. */
const WANTS_VIDEOS = "sgh:videos";

type Connection = EventTarget & { saveData?: boolean };
const connection = () => (navigator as Navigator & { connection?: Connection }).connection;

const listeners = new Set<() => void>();

function wantsVideos(): boolean {
  try {
    return localStorage.getItem(WANTS_VIDEOS) === "on";
  } catch {
    return false;
  }
}

/**
 * Anota que esta persona quiere ver los videos aunque su sistema pida menos
 * movimiento, o lo borra. Lo pide ella, con un botón que dice eso: no se supone.
 */
export function rememberVideos(on: boolean) {
  try {
    if (on) localStorage.setItem(WANTS_VIDEOS, "on");
    else localStorage.removeItem(WANTS_VIDEOS);
  } catch {
    // Sin dónde guardar, vale por esta vez en el componente que lo pidió.
  }
  for (const listener of listeners) listener();
}

function subscribe(onChange: () => void) {
  const query = window.matchMedia(REDUCED);
  listeners.add(onChange);
  query.addEventListener("change", onChange);
  connection()?.addEventListener?.("change", onChange);
  return () => {
    listeners.delete(onChange);
    query.removeEventListener("change", onChange);
    connection()?.removeEventListener?.("change", onChange);
  };
}

/** true si la persona pidió menos movimiento o gastar menos datos, y no pidió los videos igual. En el servidor, true: nada arranca antes de saberlo. */
export function useCalm() {
  return useSyncExternalStore(
    subscribe,
    () => !wantsVideos() && (window.matchMedia(REDUCED).matches || connection()?.saveData === true),
    () => true,
  );
}
