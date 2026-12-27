/**
 * Graba los tráilers de la tienda jugando cada juego de verdad.
 *
 *   pnpm trailers 2048 panal          # graba y arma esos
 *   pnpm trailers                     # todos los que tienen planos escritos
 *   pnpm trailers 2048 --shot tape    # vuelve a grabar un plano y rearma
 *   pnpm trailers 2048 --cut          # rearma con lo ya grabado
 *   pnpm trailers 2048 --preview      # sólo la tira de cuadros, sin codificar ni publicar
 *   pnpm trailers 2048 --sound        # la versión larga, con el sonido del juego (los planos de `full`)
 *   pnpm trailers mi-juego --url https://... --title "Mi juego" --draft
 *                                     # un juego sin planos: un borrador con pasos genéricos
 *
 * Los planos de cada juego están en scripts/trailers/<id>.mjs: qué se juega,
 * cuánto dura y qué texto alternativo lleva. Deja en public/trailers/<id>/ el
 * webm (VP9), el mp4 (H.264) y el póster, y los anota en
 * src/lib/games/trailers.json, que es lo que lee la tienda.
 *
 * Qué programas usa se elige con variables de entorno (ver README.es.md):
 * TRAILER_CHROME, TRAILER_FFMPEG, TRAILER_NODE, TRAILER_PLAYWRIGHT y
 * TRAILER_WORK. Nunca conecta wallets ni firma nada.
 */
import { execFileSync, spawn } from "node:child_process";
import { createReadStream, existsSync } from "node:fs";
import { mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { games } from "../src/lib/games/catalog";
import type { Trailer } from "../src/lib/games/trailers";
import type { GameManifest } from "../src/lib/games/types";
import { assemble, assembleSound, encode, encodeSound, writeJson, type Plan } from "./trailers/montage";

const ROOT = path.resolve(import.meta.dirname, "..");
const PLANS = path.join(ROOT, "scripts", "trailers");
const PUBLIC = path.join(ROOT, "public");
const MANIFEST = path.join(ROOT, "src", "lib", "games", "trailers.json");

const env = process.env;
const NODE = env.TRAILER_NODE ?? process.execPath;
const FFMPEG = env.TRAILER_FFMPEG ?? "ffmpeg";
const WORK = path.resolve(env.TRAILER_WORK ?? path.join(tmpdir(), "sgh-trailers"));

/** Un programa de Windows llamado desde WSL necesita las rutas a su manera. */
const forNode = (file: string) => (NODE.endsWith(".exe") ? execFileSync("wslpath", ["-m", file], { encoding: "utf8" }).trim() : file);

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json", ".wasm": "application/wasm", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp",
  ".gif": "image/gif", ".ico": "image/x-icon", ".woff": "font/woff", ".woff2": "font/woff2", ".ttf": "font/ttf", ".flac": "audio/flac", ".mp3": "audio/mpeg", ".ogg": "audio/ogg",
};

/** Los builds alojados salen de public/, igual que en la tienda. */
async function servePublic(): Promise<{ server: Server; base: string }> {
  const server = createServer((req, res) => {
    const file = path.join(PUBLIC, path.normalize(decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname)));
    stat(file).then(
      (info) => {
        if (!info.isFile()) return res.writeHead(404).end();
        res.writeHead(200, { "Content-Type": MIME[path.extname(file).toLowerCase()] ?? "application/octet-stream", "Content-Length": info.size });
        createReadStream(file).pipe(res);
      },
      () => res.writeHead(404).end(),
    );
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("El servidor local no abrió.");
  return { server, base: `http://127.0.0.1:${address.port}` };
}

/** La URL del juego, en inglés si se sabe pedir: es el idioma de casi todos los que ven un tráiler suelto. */
function gameUrl(game: Pick<GameManifest, "entry" | "takesLang">, base: string): string {
  const url = new URL(game.entry, base);
  if (url.origin === base || game.takesLang) url.searchParams.set("lang", "en");
  return url.href;
}

function record(job: object, file: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(NODE, [forNode(path.join(PLANS, "record.mjs")), forNode(file)], { stdio: "inherit" });
    child.on("error", reject);
    child.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`La grabación terminó con ${code}.`))));
  });
}

type Target = { id: string; title: string; cover: GameManifest["cover"]; entry: string; takesLang?: true };

/** Los planos de un juego (scripts/trailers/<id>.mjs): los del corto y, si están escritos, los de la versión con sonido. */
type Written = Plan & { alt: Trailer["alt"]; full?: Partial<Plan & { alt: Trailer["alt"] }> };

/** Un juego sin planos: se abre, se juega un poco a ciegas y sale un borrador para mirar. */
const DRAFT = {
  shots: [
    { name: "opening", seconds: 4, steps: [{ wait: 4000 }] },
    { name: "play", seconds: 5, steps: [{ click: "^(play|start|jugar|empezar)" }, { wait: 1500 }, { press: "Enter" }, { hold: ["ArrowRight", 1200] }, { press: "Space" }, { hold: ["ArrowUp", 900] }] },
    { name: "more", seconds: 4, steps: [{ clickAt: [0.5, 0.5] }, { hold: ["ArrowLeft", 900] }, { press: "Space" }, { clickAt: [0.4, 0.6] }, { wait: 800 }] },
  ],
};

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      shot: { type: "string", multiple: true },
      cut: { type: "boolean", default: false },
      take: { type: "boolean", default: false },
      preview: { type: "boolean", default: false },
      sound: { type: "boolean", default: false },
      draft: { type: "boolean", default: false },
      url: { type: "string" },
      title: { type: "string" },
    },
  });
  const written = (await readdir(PLANS)).filter((f) => f.endsWith(".mjs") && f !== "record.mjs" && f !== "sound.mjs").map((f) => f.slice(0, -4));
  const ids = positionals.length ? positionals : games.filter((g) => written.includes(g.id)).map((g) => g.id);
  const { server, base } = await servePublic();

  try {
    for (const id of ids) {
      const listed = games.find((g) => g.id === id);
      if (!listed && !values.url) throw new Error(`${id} no está en el catálogo: pasá --url (y --title).`);
      const target: Target = { ...(listed ?? { cover: { from: "#161617", to: "#2bb7ff", glyph: "grid" as const } }), id, title: values.title ?? listed?.title ?? id, entry: values.url ?? listed!.entry };
      const planFile = path.join(PLANS, `${id}.mjs`);
      const hasPlan = existsSync(planFile);
      if (!hasPlan && !values.draft) throw new Error(`${id} no tiene planos en scripts/trailers/${id}.mjs. Con --draft sale un borrador.`);

      const written = hasPlan ? ((await import(pathToFileURL(planFile).href)) as { plan: Written }).plan : null;
      const { full } = written ?? {};
      if (values.sound && !full) throw new Error(`${id} no tiene escrita la versión con sonido (\`full\` en scripts/trailers/${id}.mjs).`);

      const dir = path.join(WORK, id, ...(values.sound ? ["full"] : []));
      await mkdir(dir, { recursive: true });
      console.log(`${id}`);
      if (!values.cut) {
        const job = {
          ...target,
          url: gameUrl(target, base),
          base,
          plan: hasPlan ? forNode(planFile) : null,
          fallback: DRAFT,
          sound: values.sound,
          out: forNode(dir),
          only: values.shot,
          chrome: env.TRAILER_CHROME,
          playwright: env.TRAILER_PLAYWRIGHT ?? "playwright",
        };
        const jobFile = path.join(dir, "job.json");
        await writeJson(jobFile, job);
        await record(job, jobFile);
      }
      if (values.take) continue;

      const plan = values.sound ? { ...written!, ...full } : written;
      const seconds = await assemble(FFMPEG, dir, plan ?? DRAFT);
      if (values.sound) await assembleSound(FFMPEG, dir, plan!, seconds);
      if (values.preview) {
        console.log(`  ${seconds.toFixed(1)} s. Tira de cuadros: ${path.join(dir, "sheet.jpg")}`);
        continue;
      }
      await (values.sound ? encodeSound : encode)(FFMPEG, dir, seconds);
      if (!plan) {
        console.log(`  borrador de ${seconds.toFixed(1)} s en ${dir}`);
        continue;
      }
      const out = path.join(PUBLIC, "trailers", id);
      await mkdir(out, { recursive: true });
      const [webm, mp4, poster] = values.sound ? ["full.webm", "full.mp4", "full.jpg"] : ["trailer.webm", "trailer.mp4", "poster.jpg"];
      // Escritos de nuevo y no copiados: desde un disco de Windows, copiar trae permisos de ejecución.
      for (const file of [webm, mp4, poster]) await writeFile(path.join(out, file), await readFile(path.join(dir, file)), { mode: 0o644 });
      const manifest = JSON.parse(await readFile(MANIFEST, "utf8")) as Record<string, Trailer>;
      const url = (file: string) => `/trailers/${id}/${file}`;
      const files = { webm: url(webm), mp4: url(mp4), poster: url(poster), seconds: Math.round(seconds * 10) / 10, alt: plan.alt };
      const { sound } = manifest[id] ?? {};
      if (values.sound && !manifest[id]) throw new Error(`${id} todavía no tiene el tráiler corto: va primero.`);
      manifest[id] = values.sound ? { ...manifest[id], sound: files } : { ...files, ...(sound && { sound }) };
      await writeJson(MANIFEST, Object.fromEntries(Object.entries(manifest).sort(([a], [b]) => a.localeCompare(b))));
      const sizes = await Promise.all([webm, mp4, poster].map(async (f) => `${f.split(".")[1]} ${Math.round((await stat(path.join(out, f))).size / 1000)} kB`));
      console.log(`  ${seconds.toFixed(1)} s, ${sizes.join(", ")}. Tira de cuadros: ${path.join(dir, "sheet.jpg")}`);
    }
  } finally {
    server.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
