/**
 * El calendario del Desafío diario. Un día es el tiempo de la red en segundos
 * dividido 86.400, en UTC, igual que en el contrato (docs/verified-runs.md).
 */

const DAY_MS = 86_400_000;
/** Cuánto acepta el contrato una partida del día anterior: la primera hora del nuevo. */
export const GRACE_MS = 3_600_000;

export const dayOf = (ms: number) => Math.floor(ms / DAY_MS);

/** Cuándo termina el día, en milisegundos desde 1970. */
export const closesAt = (day: number) => (day + 1) * DAY_MS;

/** Hasta cuándo se puede verificar una partida de ese día. */
export const verifiableUntil = (day: number) => closesAt(day) + GRACE_MS;

/** "07:42:10": lo que falta, en horas, minutos y segundos. Nunca negativo. */
export function countdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const part = (n: number) => String(n).padStart(2, "0");
  return `${part(Math.floor(total / 3600))}:${part(Math.floor(total / 60) % 60)}:${part(total % 60)}`;
}

/**
 * La racha que se puede mostrar hoy. El contrato guarda la del último día
 * jugado: si ese día no fue hoy ni ayer, ya se cortó.
 */
export function liveStreak(profile: { streak: number; lastDay: number } | null, today: number): number {
  return profile && today - profile.lastDay <= 1 ? profile.streak : 0;
}
