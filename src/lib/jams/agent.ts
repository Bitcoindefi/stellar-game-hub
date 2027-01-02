import type { Locale } from "@/lib/i18n/config";
import { JAMS_CHECKED_ON, PENDING_JAMS, type AiRule, type Jam, type JamKind } from "./events";
import { jamsAt } from "./when";

/** La lista de eventos en el texto que lee un agente. Las fechas van en UTC y completas. */

const AI_RULE: Record<AiRule, string> = {
  required: "AI is required",
  allowed: "AI is allowed",
  "code-only": "no AI-generated art or audio",
  banned: "AI-generated content is banned, code included: don't enter a game you wrote",
};

function entry(jam: Jam, lang: Locale): string {
  const place = jam.place ? ` In person: ${jam.place[lang]}.` : "";
  const prize = jam.prize ? ` Prize: ${jam.prize[lang]}.` : "";
  return [
    `- ${jam.name} [${jam.kind}], by ${jam.host}. ${jam.about[lang]}`,
    `  Submissions: ${jam.starts} to ${jam.ends}.${place}${prize}`,
    `  AI: ${jam.ai ? AI_RULE[jam.ai] : "not confirmed, read the rules"}.${jam.web ? " Takes browser games." : ""}`,
    `  ${jam.url}`,
  ].join("\n");
}

export function jamsText(now: number, { kind, ai, lang }: { kind?: JamKind; ai?: boolean; lang: Locale }): string {
  const keep = (jam: Pick<Jam, "kind" | "ai">) => (!kind || jam.kind === kind) && (!ai || jam.ai === "required" || jam.ai === "allowed");
  const { open, soon } = jamsAt(now);
  const group = (title: string, jams: Jam[]) => (jams.length > 0 ? [`## ${title}`, jams.map((jam) => entry(jam, lang)).join("\n")] : []);
  const pending = PENDING_JAMS.filter(keep).map((jam) => `- ${jam.name} [${jam.kind}]: ${jam.usually[lang]}. ${jam.url}`);
  const found = [...group("Open now", open.filter(keep)), ...group("Coming up", soon.filter(keep)), ...(pending.length > 0 ? ["## No date yet", pending.join("\n")] : [])];
  if (found.length === 0) return "Nothing matches right now. Ask again without filters.";
  return [
    ...found,
    `Dates were read on each event's page on ${JAMS_CHECKED_ON} and can change: open the page and read the rules with the person before you start. Joining, accepting rules and submitting is up to them.`,
  ].join("\n\n");
}
