import { JAMS, type Jam } from "./events";

/** En qué anda cada evento y cómo se dice. Todo recibe la hora: nada la lee por su cuenta. */

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** Un evento por días enteros, sin hora: cada lugar pone la suya. */
export const wholeDays = (at: string) => at.length === 10;

export const startOf = (jam: Jam) => Date.parse(jam.starts);
/** El último momento. Por días enteros, hasta que ese día termina en el último lugar del mundo (UTC-12). */
export const endOf = (jam: Jam) => Date.parse(jam.ends) + (wholeDays(jam.ends) ? DAY + 12 * HOUR : 0);

/** Los abiertos, por el que cierra antes, y los que vienen, por el que empieza antes. Los terminados no están. */
export function jamsAt(now: number, all: readonly Jam[] = JAMS): { open: Jam[]; soon: Jam[] } {
  const live = all.filter((jam) => endOf(jam) > now);
  return {
    open: live.filter((jam) => startOf(jam) <= now).sort((a, b) => endOf(a) - endOf(b)),
    soon: live.filter((jam) => startOf(jam) > now).sort((a, b) => startOf(a) - startOf(b)),
  };
}

/** La fecha que importa de cada uno: cuándo cierra si está abierto, cuándo empieza si no. */
export const nextDate = (jam: Jam, now: number) => (startOf(jam) <= now ? endOf(jam) : startOf(jam));

/** Los que tienen su fecha más cerca, abiertos o por abrir. */
export function nextJams(now: number, count: number): Jam[] {
  const { open, soon } = jamsAt(now);
  return [...open, ...soon].sort((a, b) => nextDate(a, now) - nextDate(b, now)).slice(0, count);
}

/**
 * "dentro de 3 días", "in 2 months". Siempre para abajo, así nadie cree que tiene
 * más tiempo del que le queda. No dice "mañana": eso depende del calendario de
 * quien mira, y esto cuenta horas.
 */
export function howLong(ms: number, locale: string): string {
  const say = new Intl.RelativeTimeFormat(locale, { numeric: "always" });
  if (ms < HOUR) return say.format(Math.max(1, Math.floor(ms / 60_000)), "minute");
  if (ms < DAY) return say.format(Math.floor(ms / HOUR), "hour");
  if (ms < 60 * DAY) return say.format(Math.floor(ms / DAY), "day");
  return say.format(Math.floor(ms / (30.4 * DAY)), "month");
}

/** Sin zona, la de quien mira. Los de días enteros no tienen hora que correr: van en UTC. */
const zoneFor = (at: string, timeZone?: string) => (wholeDays(at) ? "UTC" : timeZone);

/** El día y el mes cortos, para el cuadro de la fecha. */
export function dayAndMonth(at: string, locale: string, timeZone?: string): { day: string; month: string } {
  const zone = zoneFor(at, timeZone);
  const date = new Date(at);
  return {
    day: date.toLocaleDateString(locale, { day: "numeric", timeZone: zone }),
    month: date.toLocaleDateString(locale, { month: "short", timeZone: zone }).replace(".", ""),
  };
}

const longDay = (at: string, locale: string, timeZone?: string) => new Date(at).toLocaleDateString(locale, { day: "numeric", month: "long", timeZone: zoneFor(at, timeZone) });

/** "12 de enero, 16:00", o sólo el día si no hay hora. */
export function moment(at: string, locale: string, timeZone?: string): string {
  const day = longDay(at, locale, timeZone);
  if (wholeDays(at)) return day;
  const clock: Intl.DateTimeFormatOptions = locale.startsWith("es") ? { hour: "2-digit", minute: "2-digit", hourCycle: "h23" } : { hour: "numeric", minute: "2-digit" };
  return `${day}, ${new Date(at).toLocaleTimeString(locale, { ...clock, timeZone })}`;
}

/** Las dos puntas de un evento, sin repetir el mes: "8" y "17 de enero", "January 8" y "17". */
export function daysOf({ starts, ends }: Pick<Jam, "starts" | "ends">, locale: string, timeZone?: string): [from: string, to: string] {
  const [a, b] = [starts, ends].map((at) => ({ long: longDay(at, locale, timeZone), ...dayAndMonth(at, locale, timeZone) }));
  if (a.month !== b.month) return [a.long, b.long];
  return locale.startsWith("es") ? [a.day, b.long] : [a.long, b.day];
}
