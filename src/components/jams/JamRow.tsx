"use client";

import { useLang, useT } from "@/components/i18n/I18nProvider";
import type { Jam, PendingJam } from "@/lib/jams/events";
import { dayAndMonth, daysOf, endOf, howLong, moment, startOf, wholeDays } from "@/lib/jams/when";

/**
 * Un evento: su fecha en una ventana, qué es, y cuánto falta. La fecha grande es
 * la que apura: cuándo cierra si está abierto, cuándo empieza si todavía no.
 *
 * `local` es false hasta que la página está en el navegador: recién ahí se sabe
 * la zona horaria de quien mira, y las horas pasan de UTC a la suya.
 */
export function JamRow({ jam, now, local, short = false }: Readonly<{ jam: Jam; now: number; local: boolean; short?: boolean }>) {
  const lang = useLang();
  const dict = useT();
  const t = dict.jams;
  const zone = local ? undefined : "UTC";
  const open = startOf(jam) <= now;
  const at = open ? jam.ends : jam.starts;
  const { day, month } = dayAndMonth(at, dict.locale, zone);
  const left = howLong((open ? endOf(jam) : startOf(jam)) - now, dict.locale);

  return (
    <JamLink
      href={jam.url}
      label={t.openLabel(jam.name)}
      stamp={
        <>
          <span suppressHydrationWarning className="cifra text-[2rem] leading-none md:text-[2.5rem]">
            {day}
          </span>
          <span suppressHydrationWarning className="heading mt-1 text-[0.9375rem] leading-none text-muted">
            {month}
          </span>
        </>
      }
      short={short}
      facts={<JamFacts jam={jam} short={short} />}
      side={
        <>
          <span suppressHydrationWarning className="block font-semibold text-text">
            {open ? t.closes(left) : t.starts(left)}
          </span>
          {!short && (
            <span suppressHydrationWarning className="mt-0.5 block text-muted">
              {open ? moment(jam.ends, dict.locale, zone) : t.range(...daysOf(jam, dict.locale, zone))}
              {open && !local && !wholeDays(jam.ends) && " UTC"}
            </span>
          )}
          {jam.prize && <span className="mt-0.5 block text-muted">{jam.prize[lang]}</span>}
        </>
      }
    >
      <JamWords jam={jam} short={short} place={jam.place?.[lang]} />
    </JamLink>
  );
}

/** Uno que vuelve siempre y todavía no dijo cuándo. */
export function PendingRow({ jam }: Readonly<{ jam: PendingJam }>) {
  const lang = useLang();
  const t = useT().jams;
  return (
    <JamLink href={jam.url} label={t.openLabel(jam.name)} stamp={<span className="cifra text-[2rem] text-line-strong md:text-[2.5rem]">?</span>} facts={<JamFacts jam={jam} />} side={<span className="block text-muted">{jam.usually[lang]}</span>}>
      <JamWords jam={jam} />
    </JamLink>
  );
}

function JamWords({ jam, short = false, place }: Readonly<{ jam: Jam | PendingJam; short?: boolean; place?: string }>) {
  const lang = useLang();
  const t = useT().jams;
  return (
    <>
      <span className="heading block text-[1.1875rem] leading-tight md:text-[1.375rem]">{jam.name}</span>
      <span className="mt-1 block text-[0.9375rem] text-muted">{[t.kinds[jam.kind], short ? null : jam.host, place].filter(Boolean).join(" · ")}</span>
      {!short && <span className="mt-2 block max-w-[62ch] leading-snug">{jam.about[lang]}</span>}
    </>
  );
}

/** Lo que decide si te sirve: qué dicen sus reglas de la IA y si toma juegos web. */
function JamFacts({ jam, short = false }: Readonly<{ jam: Jam | PendingJam; short?: boolean }>) {
  const t = useT().jams;
  return (
    <>
      {jam.ai && <span className="block font-semibold text-text">{t.ai[jam.ai]}</span>}
      {!short && jam.web && <span className="block text-muted">{t.web}</span>}
    </>
  );
}

function JamLink({
  href,
  label,
  stamp,
  facts,
  side,
  short = false,
  children,
}: Readonly<{ href: string; label: string; stamp: React.ReactNode; facts: React.ReactNode; side: React.ReactNode; short?: boolean; children: React.ReactNode }>) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener"
      aria-label={label}
      className={`group grid h-full grid-cols-[4.5rem_minmax(0,1fr)] gap-x-4 gap-y-3 rounded-(--radius-panel) bg-surface p-3 transition-colors duration-[var(--tap-fast)] ease-(--ease-out) hover:bg-surface-2 md:p-4 ${short ? "content-start" : "md:grid-cols-[5.5rem_minmax(0,1fr)_14rem] md:gap-x-6 lg:grid-cols-[5.5rem_minmax(0,1fr)_12rem_14rem]"}`}
    >
      <span className={`ventana flex aspect-square flex-col items-center justify-center self-start bg-hueco ${short ? "" : "max-lg:row-span-3"}`}>{stamp}</span>
      <span className="min-w-0">{children}</span>
      <span className={`text-[0.9375rem] leading-snug empty:hidden ${short ? "col-span-2" : "max-lg:col-start-2 max-lg:row-start-2 lg:pt-0.5"}`}>{facts}</span>
      <span className={`text-[0.9375rem] leading-snug ${short ? "col-span-2" : "max-md:col-start-2 md:col-start-3 md:row-start-1 md:text-right lg:col-start-4 lg:pt-0.5"}`}>{side}</span>
    </a>
  );
}
