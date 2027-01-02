"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { SectionHeader } from "@/components/games/GameCard";
import { nextJams } from "@/lib/jams/when";
import { JamRow } from "./JamRow";
import { useMinute } from "./useMinute";

const SHOWN = 4;

/** En la portada: los cuatro eventos con la fecha más cerca. Si no queda ninguno, la fila no está. */
export function JamStrip({ clock }: Readonly<{ clock: number }>) {
  const dict = useT();
  const minute = useMinute();
  const now = minute ?? clock;
  const jams = nextJams(now, SHOWN);
  if (jams.length === 0) return null;
  return (
    <section className="mt-14 md:mt-20">
      <SectionHeader title={dict.jams.title} subtitle={dict.jams.strip} href="/jams" hrefLabel={dict.common.viewAll} />
      <ul className="grid gap-3 md:grid-cols-2 md:gap-4 xl:grid-cols-4">
        {jams.map((jam) => (
          <li key={jam.id}>
            <JamRow jam={jam} now={now} local={minute !== null} short />
          </li>
        ))}
      </ul>
    </section>
  );
}
