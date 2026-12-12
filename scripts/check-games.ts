/**
 * Chequeo de salud del catálogo: pide la página de cada juego y avisa de los
 * que dejaron de responder o cambiaron sus headers de iframe.
 *
 *   pnpm check:games
 *
 * Sale con código 1 si algún juego está caído, para que el workflow semanal
 * falle y GitHub avise. Un juego que el hub abre adentro y que ahora prohíbe
 * iframes es sólo un aviso: hay que poner `embeddable: false` en su manifiesto.
 */
import { appendFile } from "node:fs/promises";
import { games } from "../src/lib/games/catalog";
import { isExternal } from "../src/lib/games/types";
import { frameBlocked } from "./frame-headers";

const USER_AGENT = "StellarGameHub-health/1.0 (+https://stellargame.vercel.app)";
const CONCURRENCY = 6;

type Result = { id: string; url: string; status: number | null; error: string | null; frameChanged: boolean };

async function check(id: string, url: string, embeddable: boolean): Promise<Result> {
  // Dos intentos: un sitio en Vercel o Render puede tardar en despertar.
  let last: Result = { id, url, status: null, error: "sin respuesta", frameChanged: false };
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, { redirect: "follow", headers: { "User-Agent": USER_AGENT }, signal: AbortSignal.timeout(25_000) });
      const blocked = frameBlocked(Object.fromEntries(res.headers.entries()));
      last = { id, url, status: res.status, error: null, frameChanged: res.status < 400 && embeddable && blocked };
      // 401, 403 y 429 son sitios vivos que no quieren robots.
      if (res.status < 400 || [401, 403, 429].includes(res.status)) return last;
    } catch (e) {
      last = { id, url, status: null, error: e instanceof Error ? e.message.split("\n")[0] : String(e), frameChanged: false };
    }
  }
  return last;
}

async function main() {
  const targets = games.filter(isExternal);
  const results: Result[] = [];
  let next = 0;
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      while (next < targets.length) {
        const game = targets[next++];
        results.push(await check(game.id, game.entry, game.embeddable !== false));
      }
    }),
  );
  results.sort((a, b) => a.id.localeCompare(b.id));

  const down = results.filter((r) => r.error || (r.status !== null && r.status >= 400 && ![401, 403, 429].includes(r.status)));
  const frames = results.filter((r) => r.frameChanged);
  for (const r of results) {
    const mark = down.includes(r) ? "CAÍDO" : r.frameChanged ? "iframe" : "ok";
    console.log(`${mark.padEnd(7)} ${r.id.padEnd(22)} ${String(r.status ?? "-").padEnd(4)} ${r.error ?? ""}`);
  }
  console.log(`\n${results.length - down.length}/${results.length} juegos responden.`);

  const summary = [
    `## Salud del catálogo`,
    ``,
    `${results.length - down.length} de ${results.length} juegos responden.`,
    ...(down.length ? [``, `### Caídos`, ...down.map((r) => `- \`${r.id}\` ${r.url} (${r.status ?? r.error})`)] : []),
    ...(frames.length
      ? [``, `### Ahora prohíben abrirse en un iframe`, ...frames.map((r) => `- \`${r.id}\` ${r.url}: poner \`embeddable: false\` en el manifiesto`)]
      : []),
    ``,
  ].join("\n");
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, summary);

  if (down.length) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
