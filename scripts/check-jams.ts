/**
 * Compara las fechas de src/lib/jams/events.json con la página de cada evento:
 *
 *   pnpm check:jams
 *
 * En itch.io la página dice las fechas exactas y se comparan. En los demás sitios
 * sólo se mira que la página siga en pie; los que no dejan entrar a un programa
 * (403 o 405) quedan para revisar a mano.
 */
import { JAMS, PENDING_JAMS } from "../src/lib/jams/events";
import { endOf } from "../src/lib/jams/when";

const WAIT_MS = 20_000;
const DATES = /(?:Submissions open from|It ran from)\s+(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d)\s+to\s+(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d)/;
const iso = (text: string) => `${text.replace(" ", "T")}Z`;

async function look(jam: { name: string; url: string; starts?: string; ends?: string }): Promise<{ bad: boolean; line: string }> {
  try {
    const answer = await fetch(jam.url, { signal: AbortSignal.timeout(WAIT_MS), headers: { "user-agent": "Mozilla/5.0 (check-jams)" } });
    if (answer.status === 403 || answer.status === 405) return { bad: false, line: `a mano  ${jam.name}: no deja entrar a un programa. ${jam.url}` };
    if (!answer.ok) return { bad: true, line: `MAL     ${jam.name}: contesta ${answer.status}. ${jam.url}` };
    if (!jam.url.startsWith("https://itch.io/jam/") || !jam.starts || !jam.ends) return { bad: false, line: `en pie  ${jam.name}` };
    const text = (await answer.text()).replace(/<[^<>]*>/g, " ").replace(/\s+/g, " ");
    const found = DATES.exec(text);
    if (!found) return { bad: true, line: `MAL     ${jam.name}: la página ya no dice las fechas. ${jam.url}` };
    const [starts, ends] = [iso(found[1]), iso(found[2])];
    if (Date.parse(starts) === Date.parse(jam.starts) && Date.parse(ends) === Date.parse(jam.ends)) return { bad: false, line: `bien    ${jam.name}` };
    return { bad: true, line: `MAL     ${jam.name}: la página dice ${starts} a ${ends}, y acá ${jam.starts} a ${jam.ends}` };
  } catch (e) {
    return { bad: true, line: `MAL     ${jam.name}: ${e instanceof Error ? e.message : e}` };
  }
}

async function main() {
  const live = JAMS.filter((jam) => endOf(jam) > Date.now());
  const results = await Promise.all([...live, ...PENDING_JAMS].map(look));
  for (const { line } of results) console.log(line);
  const over = JAMS.length - live.length;
  if (over > 0) console.log(`\n${over} ya terminaron: se pueden sacar de la lista.`);
  if (results.some((r) => r.bad)) process.exitCode = 1;
}

void main();
