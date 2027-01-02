"use client";

import { useState } from "react";
import { useT } from "@/components/i18n/I18nProvider";
import { PENDING_JAMS, type Jam, type PendingJam } from "@/lib/jams/events";
import { jamsAt } from "@/lib/jams/when";
import { JamRow, PendingRow } from "./JamRow";
import { useMinute } from "./useMinute";

const FILTERS = {
  all: () => true,
  jam: (jam) => jam.kind === "jam",
  hackathon: (jam) => jam.kind === "hackathon",
  ai: (jam) => jam.ai === "required" || jam.ai === "allowed",
  web: (jam) => jam.web === true,
} satisfies Record<string, (jam: Jam | PendingJam) => boolean>;
type Filter = keyof typeof FILTERS;

/** La lista entera: los abiertos, los que vienen y los que todavía no dieron fecha. */
export function JamBoard({ clock }: Readonly<{ clock: number }>) {
  const t = useT().jams;
  const minute = useMinute();
  const [filter, setFilter] = useState<Filter>("all");
  const now = minute ?? clock;
  const keep = FILTERS[filter];
  const { open, soon } = jamsAt(now);
  const groups = [
    { key: "open" as const, jams: open.filter((jam) => keep(jam)) },
    { key: "soon" as const, jams: soon.filter((jam) => keep(jam)) },
  ];
  const pending = PENDING_JAMS.filter((jam) => keep(jam));

  return (
    <>
      <fieldset aria-label={t.filterLabel} className="mt-6 flex min-w-0 flex-wrap gap-2">
        {(Object.keys(FILTERS) as Filter[]).map((key) => (
          <button key={key} type="button" className="tag" aria-pressed={filter === key} onClick={() => setFilter(key)}>
            {t.filters[key]}
          </button>
        ))}
      </fieldset>
      <div className="mt-10 flex flex-col gap-12 md:mt-12 md:gap-14">
        {groups.map(
          ({ key, jams }) =>
            jams.length > 0 && (
              <Group key={key} title={t.groups[key]}>
                {jams.map((jam) => (
                  <li key={jam.id}>
                    <JamRow jam={jam} now={now} local={minute !== null} />
                  </li>
                ))}
              </Group>
            ),
        )}
        {pending.length > 0 && (
          <Group title={t.groups.pending}>
            {pending.map((jam) => (
              <li key={jam.id}>
                <PendingRow jam={jam} />
              </li>
            ))}
          </Group>
        )}
      </div>
    </>
  );
}

function Group({ title, children }: Readonly<{ title: string; children: React.ReactNode }>) {
  return (
    <section>
      <h2 className="heading text-[1.625rem] md:text-[2rem]">{title}</h2>
      <ul className="mt-4 flex flex-col gap-3">{children}</ul>
    </section>
  );
}
