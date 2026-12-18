/**
 * Junta juegos web3 de otros ecosistemas a partir de directorios públicos y
 * escribe src/lib/web3-directory/directory.json, que es lo que muestra la
 * página "Otros ecosistemas".
 *
 *   pnpm scrape:web3            todas las fuentes, comprobando cada sitio
 *   pnpm scrape:web3 --no-check sin comprobar que los sitios respondan
 *
 * Fuentes (ver SOURCES en src/lib/web3-directory/parse.ts): datos que sus
 * dueños publican para que se reutilicen (repos públicos y una API abierta).
 * No se raspa el HTML de ningún sitio ni se esquiva ninguna protección. De
 * cada juego se guarda sólo el nombre, la URL y la cadena.
 *
 * Una fuente que falla no corta el resto: queda anotada en el archivo y se
 * conserva lo que esa fuente había traído la vez anterior.
 */
import { execFile } from "node:child_process";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { games } from "../src/lib/games/catalog";
import {
  SOURCES,
  fromBase,
  fromCartridge,
  fromDefiLlama,
  fromMonad,
  hostOf,
  mergeDirectory,
  type DirectoryFile,
  type DirectoryGame,
  type SourceId,
} from "../src/lib/web3-directory/parse";

const run = promisify(execFile);
const ROOT = path.resolve(import.meta.dirname, "..");
const OUT = path.join(ROOT, "src", "lib", "web3-directory", "directory.json");
const USER_AGENT = "StellarGameHub-directory/1.0 (+https://stellargame.vercel.app/web3/otras-cadenas)";
const CHECK = !process.argv.includes("--no-check");
const CHECK_CONCURRENCY = 8;

async function getJson(url: string): Promise<unknown> {
  const res = await fetch(url, { headers: { "User-Agent": USER_AGENT, Accept: "application/json" }, signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

/** Los presets de Cartridge son un archivo por juego: se clona el repo y se leen. */
async function cartridgeConfigs() {
  const dir = await mkdtemp(path.join(tmpdir(), "presets-"));
  try {
    await run("git", ["clone", "--quiet", "--depth", "1", "https://github.com/cartridge-gg/presets", dir], { timeout: 120_000 });
    const ids = (await readdir(path.join(dir, "configs"), { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name);
    const configs: { id: string; config: unknown }[] = [];
    for (const id of ids) {
      try {
        configs.push({ id, config: JSON.parse(await readFile(path.join(dir, "configs", id, "config.json"), "utf8")) });
      } catch {
        // Un preset sin config.json legible se saltea.
      }
    }
    return configs;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

const FETCHERS: Record<SourceId, () => Promise<DirectoryGame[]>> = {
  base: async () => fromBase(await getJson("https://raw.githubusercontent.com/base/web/master/apps/web/src/data/ecosystem.json")),
  monad: async () => fromMonad(await getJson("https://raw.githubusercontent.com/monad-xyz/protocols/refs/heads/main/protocols-mainnet.json")),
  cartridge: async () => fromCartridge(await cartridgeConfigs()),
  defillama: async () => fromDefiLlama(await getJson("https://api.llama.fi/protocols")),
};

/**
 * null si el sitio contesta; si no, por qué se lo da por caído. Un 401, 403 o
 * 429 cuenta como vivo: es un sitio que existe y no quiere robots, no uno caído.
 */
async function whyDead(url: string): Promise<string | null> {
  let reason = "sin respuesta";
  for (const method of ["HEAD", "GET"]) {
    try {
      const res = await fetch(url, { method, redirect: "follow", headers: { "User-Agent": USER_AGENT }, signal: AbortSignal.timeout(15_000) });
      if (res.status < 400 || [401, 403, 405, 429].includes(res.status)) return null;
      reason = `HTTP ${res.status}`;
      if (res.status === 404 || res.status === 410) return reason;
    } catch (e) {
      const cause = e instanceof Error && e.cause instanceof Error ? ` (${(e.cause as NodeJS.ErrnoException).code ?? e.cause.message})` : "";
      reason = `${e instanceof Error ? e.name : "error"}${cause}`.slice(0, 80);
    }
  }
  return reason;
}

async function filterAlive(list: DirectoryGame[]) {
  const ok: DirectoryGame[] = [];
  const dead: { game: DirectoryGame; reason: string }[] = [];
  let next = 0;
  await Promise.all(
    Array.from({ length: CHECK_CONCURRENCY }, async () => {
      while (next < list.length) {
        const game = list[next++];
        const reason = await whyDead(game.url);
        if (reason) dead.push({ game, reason });
        else ok.push(game);
      }
    }),
  );
  const order = new Map(list.map((g, i) => [g, i]));
  ok.sort((a, b) => order.get(a)! - order.get(b)!);
  return { ok, dead };
}

async function main() {
  let previous: DirectoryFile | null = null;
  try {
    previous = JSON.parse(await readFile(OUT, "utf8")) as DirectoryFile;
  } catch {
    // Primera vez.
  }

  const lists: DirectoryGame[][] = [];
  const report: DirectoryFile["sources"] = [];
  for (const source of SOURCES) {
    try {
      const found = await FETCHERS[source.id]();
      lists.push(found);
      report.push({ id: source.id, found: found.length, listed: 0, error: null });
      console.log(`ok   ${source.id.padEnd(10)} ${found.length} juegos`);
    } catch (e) {
      const error = e instanceof Error ? e.message.split("\n")[0].slice(0, 200) : String(e);
      const kept = previous?.games.filter((g) => g.source === source.id) ?? [];
      lists.push(kept);
      report.push({ id: source.id, found: 0, listed: 0, error });
      console.log(`FAIL ${source.id.padEnd(10)} ${error} (se conservan ${kept.length} de la vez anterior)`);
    }
  }

  // Lo que ya está en el catálogo del hub no se repite en el directorio.
  const inCatalog = games.flatMap((g) => [g.entry, g.websiteUrl]).filter((u): u is string => Boolean(u) && /^https:/.test(u!)).map(hostOf);
  let merged = mergeDirectory(lists, inCatalog);
  console.log(`\n${merged.length} juegos después de unir y sacar repetidos.`);

  if (CHECK) {
    const { ok, dead } = await filterAlive(merged);
    for (const { game, reason } of dead) console.log(`caído  ${game.url}  ${reason}`);
    console.log(`${dead.length} sitios no respondieron y quedan afuera.`);
    merged = ok;
  }

  // Una corrida que pierde más de la mitad del directorio es una fuente rota o
  // la red caída, no una novedad: no se pisa lo que había.
  if (previous && previous.games.length >= 20 && merged.length < previous.games.length / 2) {
    console.error(`El directorio pasaría de ${previous.games.length} a ${merged.length} juegos: no se guarda.`);
    process.exit(1);
  }

  for (const row of report) row.listed = merged.filter((g) => g.source === row.id).length;
  const file: DirectoryFile = { generatedAt: new Date().toISOString(), sources: report, games: merged };
  await writeFile(OUT, `${JSON.stringify(file, null, 2)}\n`);
  console.log(`\n${merged.length} juegos en ${path.relative(ROOT, OUT)}.`);

  // Si ninguna fuente contestó, algo anda mal del lado del hub: que el job falle.
  if (report.every((r) => r.error)) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
