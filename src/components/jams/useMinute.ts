import { useSyncExternalStore } from "react";

const MINUTE = 60_000;

function subscribe(onChange: () => void) {
  const timer = setInterval(onChange, MINUTE / 2);
  return () => clearInterval(timer);
}

/** La hora de quien mira, de a un minuto. null hasta que la página está en el navegador. */
export function useMinute(): number | null {
  return useSyncExternalStore<number | null>(subscribe, () => Math.floor(Date.now() / MINUTE) * MINUTE, () => null);
}
