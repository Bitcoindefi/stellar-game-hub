/**
 * La revisión de los juegos de la comunidad: ver qué espera, probarlo, publicarlo
 * o no. Todo está en Vercel Blob, así que no hace falta un deploy: un juego
 * aprobado aparece en unos minutos.
 *
 *   TAKEDOWN_BLOB_TOKEN=... pnpm studio list
 *   pnpm studio --local list      # el estudio simulado de `pnpm dev`
 *
 * El token es el mismo que usa `pnpm takedown`, y se pasa a mano cada vez.
 * Aprobar pide el código de lo que se probó, que cubre el juego y su ficha, y
 * vuelve a leer el contrato: si el autor firmó otra cosa mientras tanto, no se
 * publica.
 */
import { takedownToken } from "../src/lib/takedowns/cli";
import { parseStudioArgs, STUDIO_USAGE, type StudioCommand } from "../src/lib/studio/cli";
import { communityId, previewBase } from "../src/lib/studio/ids";
import { LIMITS, MB } from "../src/lib/studio/limits";
import { approve, findEntry, published, reject, reviewCode, setSwitch, StudioError, sweep, usedBytes, waiting, type GameVersion, type Registry } from "../src/lib/studio/registry";
import { blobStore, updateRegistry, type StudioStore } from "../src/lib/studio/store";
import { SITE_URL } from "../src/lib/site";
import { STUDIO_ADDRESS, type Release } from "../src/lib/stellar/studio";

const LOCAL_HUB = process.env.SGH_STUDIO_HUB ?? "http://localhost:3000";
const GAMES = process.env.NEXT_PUBLIC_GAMES_ORIGIN;

const size = (bytes: number) => `${(bytes / MB).toFixed(1)} MB`;
const day = (iso: string | null) => iso?.slice(0, 16).replace("T", " ") ?? "";

function list(reg: Registry) {
  console.log(`Recibir juegos: ${reg.uploads ? "abierto" : "cerrado"}. Publicados: ${reg.games ? "a la vista" : "apagados"}.`);
  console.log(`Lugar: ${size(usedBytes(reg))} de ${size(LIMITS.hubBytes)}. Este mes (${reg.month.id || "sin uso"}): ${reg.month.uploads} de ${LIMITS.monthUploads} subidas, ${reg.month.reports} denuncias.`);
  const queue = waiting(reg).filter((e) => e.candidate!.state === "review");
  console.log(queue.length ? "\nEsperan revisión:" : "\nNada espera revisión.");
  for (const { slug, candidate } of queue) console.log(`  ${slug}  ${candidate!.build.slice(0, 12)}  v${candidate!.version}  ${day(candidate!.sentAt)}  ${candidate!.listing.title}`);
  const live = published({ ...reg, games: true });
  if (live.length) console.log("\nPublicados:");
  for (const { slug, live: v } of live) console.log(`  ${slug}  ${v!.build.slice(0, 12)}  v${v!.version}  ${day(v!.decidedAt)}  ${v!.listing.title}`);
  const reports = Object.entries(reg.reports).sort(([, a], [, b]) => b.total - a.total);
  if (reports.length) console.log("\nDenuncias:");
  for (const [slug, r] of reports) console.log(`  ${slug}  ${r.total} (${Object.entries(r.reasons).map(([k, n]) => `${k} ${n}`).join(", ")})  la última, ${day(r.lastAt)}`);
}

function show(reg: Registry, slug: string, hub: string) {
  const entry = findEntry(reg, slug);
  const v = entry?.candidate ?? entry?.live;
  if (!entry || !v) throw new StudioError("not_found", slug);
  const { listing } = v;
  const rows: [string, string][] = [
    ["Juego", `${listing.title} (${communityId(slug)}), versión ${v.version}`],
    ["Estado", `${v.state}${entry.live && entry.candidate ? `, con la versión ${entry.live.version} publicada` : ""}`],
    ["Autor", `${listing.author}, cuenta ${v.author}`],
    ["Build", v.build],
    ["Ficha", v.meta],
    ["Imágenes", `${listing.images.length}${listing.video ? " y un video" : ""}: miralas en el enlace de abajo`],
    ["Paquete", `${v.files} archivos, ${size(v.bytes)}`],
    ["Géneros", listing.genres.join(", ")],
    ["Licencia", listing.license],
    ["De terceros", listing.credits ?? "no declara nada"],
    ["Links", [listing.authorUrl, listing.repoUrl].filter(Boolean).join("  ") || "ninguno"],
    ...Object.entries(listing.text).flatMap(([lang, t]): [string, string][] => [[`Ficha (${lang})`, `${t.tagline} ${t.description.replace(/\n+/g, " ")}`], [`Controles (${lang})`, t.controls]]),
  ];
  for (const [name, value] of rows) console.log(`${name.padEnd(15)} ${value}`);
  console.log(v.notes.length ? "\nEl chequeo automático vio:" : "\nEl chequeo automático no anotó nada.");
  for (const n of v.notes) console.log(`  ${n.code}: ${n.detail}`);
  if (v.reason) console.log(`\nMotivo: ${v.reason}`);
  if (v.state !== "review") return;
  console.log(`\nJugalo acá (no lo compartas):\n  ${hub}/es/estudio/ver#${slug}.${v.key}`);
  console.log(`\nDespués:\n  pnpm studio approve ${slug} ${reviewCode(v)}\n  pnpm studio reject ${slug} ${reviewCode(v)} "motivo"`);
}

/** La firma que está en la red ahora, para no publicar algo que el autor ya cambió o retiró. */
async function signedNow(slug: string, local: boolean): Promise<Release | null> {
  if (local) return (await import("../src/lib/studio/chain-local")).localRelease(slug);
  if (!STUDIO_ADDRESS) throw new Error("el contrato studio no está desplegado: arcade.testnet.json no tiene la dirección");
  const { chainStudio } = await import("../src/lib/stellar/studio-chain");
  return chainStudio(STUDIO_ADDRESS).release(slug);
}

async function stillSigned(candidate: GameVersion, slug: string, local: boolean) {
  const release = await signedNow(slug, local);
  if (!release || release.retired) throw new Error("el autor lo retiró del contrato: no se puede publicar");
  if (release.build !== candidate.build || release.meta !== candidate.meta || release.author !== candidate.author) {
    throw new Error(`el autor firmó otra versión (${release.build.slice(0, 12)}). Esperá a que la mande y revisá ésa`);
  }
}

async function run(command: StudioCommand, store: StudioStore, local: boolean) {
  const hub = local ? LOCAL_HUB : SITE_URL;
  const { registry } = await store.read();
  const now = () => new Date();
  switch (command.kind) {
    case "list":
      return list(registry);
    case "show":
      return show(registry, command.slug, hub);
    case "check": {
      const v = findEntry(registry, command.slug)?.candidate;
      if (v?.state !== "review") throw new StudioError("not_found", command.slug);
      const { watchGame } = await import("./studio-robot");
      const origin = GAMES ?? (local ? hub : "https://sgh-juegos.vercel.app");
      return watchGame(`${origin}${previewBase(command.slug, v.key)}_sgh/frame.html`, hub);
    }
    case "approve": {
      const candidate = findEntry(registry, command.slug)?.candidate;
      if (candidate) await stillSigned(candidate, command.slug, local);
      await updateRegistry(store, (r) => approve(r, command.slug, command.code, now()));
      return console.log(`Listo: ${command.slug} está publicado. Aparece en unos minutos en ${hub}/es/games/${communityId(command.slug)}`);
    }
    case "reject":
      await updateRegistry(store, (r) => reject(r, command.slug, command.code, command.reason, now()));
      return console.log(`Listo: ${command.slug} no se publica. El autor ve el motivo en Mis juegos, y se borraron los archivos.`);
    case "switch": {
      await updateRegistry(store, (r) => setSwitch(r, command.name, command.on, now()));
      const what = command.name === "uploads" ? (command.on ? "se reciben juegos" : "no se reciben juegos") : command.on ? "los publicados están a la vista" : "los publicados están apagados";
      return console.log(`Listo: ${what}. Llega a todo el sitio en unos minutos.`);
    }
    case "clean": {
      const before = usedBytes(registry);
      const after = await updateRegistry(store, (r) => sweep(r, now()));
      return console.log(`Listo: ${size(before - usedBytes(after))} liberados.`);
    }
  }
}

async function main() {
  const parsed = parseStudioArgs(process.argv.slice(2));
  if (!parsed.ok) {
    console.error(`${parsed.error}\n\n${STUDIO_USAGE}`);
    process.exitCode = 2;
    return;
  }
  const token = takedownToken(process.env);
  if (!parsed.local && !token) {
    console.error(`Falta TAKEDOWN_BLOB_TOKEN: el token de lectura y escritura del store de Blob del hub.\n\n${STUDIO_USAGE}`);
    process.exitCode = 2;
    return;
  }
  const store = parsed.local ? (await import("../src/lib/studio/store-local")).localStore() : blobStore(token!);
  await run(parsed.command, store, parsed.local);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
