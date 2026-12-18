/**
 * Saca capturas reales de cada juego del catálogo.
 *
 *   pnpm capture:screens            # todos
 *   pnpm capture:screens runa kalien # sólo esos ids
 *
 * Abre la URL de cada juego en Chromium, espera a que cargue y guarda:
 *   public/screens/<id>/wide-1.jpg   1280x720, apenas carga
 *   public/screens/<id>/wide-N.jpg   1280x720, más adentro: los pasos de RECIPES
 *                                    o, si el juego no tiene receta, un botón
 *                                    de entrada sin wallet o un scroll
 *   public/screens/<id>/tall.jpg     720x960, vista de celular
 *
 * También escribe screens-report.json (status HTTP y si el sitio prohíbe
 * iframes), que sirve para detectar juegos caídos o que cambiaron sus headers.
 * Después de revisar las capturas, `pnpm screens:manifest` regenera
 * src/lib/games/screens.json, que es lo que lee la tienda.
 *
 * Los builds alojados (`entry` en `/games/<id>/...`) se piden a un servidor
 * local que sirva `public/`, con CAPTURE_BASE_URL:
 *   python3 -m http.server 4441 --bind 127.0.0.1 --directory public &
 *   CAPTURE_BASE_URL=http://127.0.0.1:4441 pnpm capture:screens 2048
 *
 * Nunca conecta wallets ni firma nada: sólo mira.
 */
import { chromium, type Browser, type Page } from "playwright";
import { createHash } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { games } from "../src/lib/games/catalog";
import { isExternal, type GameManifest } from "../src/lib/games/types";
import { frameBlocked } from "./frame-headers";

const ROOT = path.resolve(import.meta.dirname, "..");
const OUT = path.join(ROOT, "public", "screens");
const CONCURRENCY = Number(process.env.CAPTURE_CONCURRENCY ?? 4);
const SETTLE_MS = Number(process.env.CAPTURE_SETTLE_MS ?? 9000);
const NAV_TIMEOUT = 60_000;
/** De dónde se piden los builds alojados (`/games/<id>/...`). */
const BASE_URL = process.env.CAPTURE_BASE_URL;

/** La URL que abre la captura: la del manifiesto, o la del build alojado en BASE_URL. */
function captureUrl(game: GameManifest) {
  if (isExternal(game)) return game.entry;
  if (!BASE_URL) throw new Error(`${game.id} es un build alojado: pasá CAPTURE_BASE_URL (un servidor local de public/)`);
  return new URL(game.entry, BASE_URL).href;
}

/** Botones de "entrar al juego" que no piden wallet. Se prueba en orden. */
const ENTER_LABELS = [
  /^(play|jugar|start|empezar|comenzar)( now| game| ahora| demo| free| gratis)?$/i,
  /^(play as guest|jugar como invitado|guest|invitado|demo|try demo|practice|single ?player|vs (ai|bot|cpu)|tutorial|how to play)$/i,
  /^(enter|launch|launch app|open app|new game|nueva partida|continue|skip)$/i,
];

/**
 * Pasos para llegar a una pantalla de juego de verdad, por id. Sólo cosas que
 * haría un visitante sin cuenta: tocar "jugar", apretar una tecla, moverse.
 * Nada de conectar wallets, firmar, ni elegir un nombre de usuario.
 */
type Step =
  | { click: RegExp }
  | { clickAt: [number, number] } // fracción del viewport
  | { press: string }
  | { hold: [string, number] } // tecla, ms
  | { wait: number }
  | { shot: true };

const SHOT: Step = { shot: true };

const RECIPES: Record<string, Step[]> = {
  // El menú de Runa se dibuja en un canvas: no hay texto que buscar.
  runa: [{ clickAt: [0.23, 0.6] }, { wait: 20000 }, SHOT, { hold: ["w", 2500] }, { wait: 1500 }, SHOT],
  // La versión de exploración y diplomacia dice "Jugar" ("Continuar" con una
  // partida guardada). "Despegar" es el botón de la versión con combate, que
  // seguía en producción el 2026-12-18: sirve para las dos, pero las capturas
  // de la versión vieja no van como portada.
  "space-tokens": [{ click: /^(jugar|continuar|despegar)$/i }, { wait: 9000 }, SHOT, { hold: ["w", 2000] }, SHOT],
  kalien: [{ press: "Enter" }, { wait: 2500 }, { hold: ["ArrowUp", 1200] }, { press: "Space" }, SHOT, { wait: 3000 }, SHOT],
  "kale-grab-rush": [{ press: "Enter" }, { wait: 3000 }, { press: "1" }, { wait: 4000 }, SHOT, { hold: ["ArrowRight", 1500] }, SHOT],
  "stellar-poker": [{ clickAt: [0.5, 0.5] }, { wait: 7000 }, SHOT],
  "case-closed": [{ click: /solo investigation/i }, { wait: 7000 }, SHOT, { click: /select kit/i }, { wait: 8000 }, SHOT],
  "zk-throne": [{ click: /enter the throne/i }, { wait: 7000 }, SHOT, { click: /1 trial/i }, { wait: 7000 }, SHOT],
  "xray-games": [{ click: /enter arcade/i }, { wait: 7000 }, SHOT, { click: /^practice$/i }, { wait: 9000 }, SHOT],
  "zk-scotland-yard": [{ click: /enter game/i }, { wait: 7000 }, SHOT],
  zkombat: [{ click: /^enter$/i }, { wait: 5000 }, SHOT],
  chickenz: [{ click: /play tutorial/i }, { wait: 12000 }, SHOT, { hold: ["ArrowRight", 1500] }, SHOT],
  cyberbrawl: [{ press: "Escape" }, { clickAt: [0.827, 0.096] }, { wait: 2500 }, SHOT],
  "cosmic-coder": [{ press: "Enter" }, { wait: 5000 }, SHOT, { press: "Enter" }, { wait: 5000 }, SHOT],
  zkpoker: [{ click: /1 player/i }, { clickAt: [0.34, 0.907] }, { wait: 9000 }, SHOT],
  "veilstar-brawl": [{ click: /play now/i }, { wait: 6000 }, SHOT, { click: /practice/i }, { wait: 9000 }, SHOT],
  "zk-mastermind": [{ click: /start game/i }, { wait: 5000 }, SHOT],
  zkarcade: [{ clickAt: [0.246, 0.707] }, { wait: 7000 }, SHOT],
  // Builds alojados.
  "2048": [{ press: "ArrowUp" }, { press: "ArrowLeft" }, { press: "ArrowDown" }, { press: "ArrowRight" }, { press: "ArrowUp" }, { press: "ArrowLeft" }, { wait: 800 }, SHOT],
  panal: [{ press: "Enter" }, { wait: 6000 }, { press: "ArrowLeft" }, { wait: 2500 }, SHOT],
  "a-dark-room": [{ click: /light fire/i }, { wait: 4000 }, { click: /stoke fire/i }, { wait: 6000 }, SHOT],
  "particle-clicker": [{ clickAt: [0.5, 0.45] }, { clickAt: [0.5, 0.45] }, { clickAt: [0.5, 0.45] }, { wait: 1500 }, SHOT],
  "cuatro-en-linea": [{ click: /^start game$/i }, { wait: 1500 }, { clickAt: [0.5, 0.5] }, { wait: 2500 }, { clickAt: [0.42, 0.5] }, { wait: 2500 }, SHOT],
  neverball: [{ wait: 10000 }, SHOT],
  rompecabezas: [{ click: /^net$/i }, { wait: 5000 }, SHOT],
  // Ports web.
  // "Start New Game", el mapa con el cartel del objetivo y, con una tecla, el primer nivel.
  "hex-a-hop": [{ press: "Enter" }, { wait: 6000 }, SHOT, { clickAt: [0.5, 0.5] }, { wait: 4000 }, { press: "Space" }, { wait: 3000 }, SHOT],
  passage: [{ hold: ["ArrowRight", 4000] }, { wait: 500 }, SHOT, { hold: ["ArrowDown", 2500] }, SHOT],
  // El menú de Pingus se dibuja en el canvas: "Niveles", el primer grupo, su primer nivel (dos
  // toques: el primero puede llegar antes que la lista) y "Jugar". La lista de niveles no va en
  // las capturas (un nivel se llama como un juego comercial).
  pingus: [
    { clickAt: [0.4, 0.57] },
    { wait: 5000 },
    { clickAt: [0.5, 0.35] },
    { wait: 6000 },
    { clickAt: [0.4, 0.33] },
    { wait: 4000 },
    { clickAt: [0.4, 0.33] },
    { wait: 6000 },
    { clickAt: [0.716, 0.754] },
    { wait: 12000 },
    SHOT,
  ],
};

/**
 * Pasos que van antes de la primera captura, también en la del celular:
 * para que ninguna muestre una pantalla previa al juego (el lanzador HTML de
 * Neverball, el diálogo de sonido de A Dark Room).
 *
 * Ojo con Neverball: el menú muestra abajo una frase al azar, y alguna nombra
 * otro juego ("Not compatible with Minecraft"). Una captura de la tienda no
 * puede nombrar una marca ajena: si sale una así, repetir la captura o tapar
 * esa franja (las de 2026-12-18 se taparon con la franja de arriba, espejada).
 */
const BEFORE_FIRST: Record<string, Step[]> = {
  neverball: [{ click: /^play now$/i }, { wait: 35000 }],
  "a-dark-room": [{ click: /^disable audio$/i }, { wait: 1000 }],
  // Pingus y Passage arrancan con una pantalla de inicio: un botón o una tecla.
  pingus: [{ click: /^(jugar|play)$/i }, { wait: 12000 }],
  passage: [{ press: "Space" }, { wait: 2500 }],
};

type Report = {
  id: string;
  url: string;
  ok: boolean;
  httpStatus: number | null;
  frameBlocked: boolean;
  pageTitle: string;
  shots: string[];
  entered: string | null;
  /** Qué pasó con cada paso de la receta, para ajustar la que no anduvo. */
  steps: string[];
  error: string | null;
};

async function shoot(page: Page, file: string) {
  // Los juegos 3D tardan en soltar un cuadro cuando el runner no tiene GPU.
  const buf = await page.screenshot({ type: "jpeg", quality: 82, animations: "allow", caret: "hide", timeout: 90_000 });
  await writeFile(file, buf);
  return createHash("sha1").update(buf).digest("hex");
}

/** Cierra banners de cookies comunes para que no tapen la captura. */
async function dismissBanners(page: Page) {
  for (const label of [/^(reject all|rechazar( todo)?|decline|only necessary|solo necesarias)$/i, /^(got it|entendido|ok|close|cerrar|×|✕)$/i]) {
    const btn = page.getByRole("button", { name: label }).first();
    if (await btn.isVisible().catch(() => false)) await btn.click({ timeout: 1500 }).catch(() => {});
  }
}

async function tryEnter(page: Page): Promise<string | null> {
  for (const label of ENTER_LABELS) {
    for (const role of ["button", "link"] as const) {
      const el = page.getByRole(role, { name: label }).first();
      if (!(await el.isVisible().catch(() => false))) continue;
      const name = ((await el.textContent().catch(() => "")) ?? "").trim().slice(0, 40);
      // Los links que salen del sitio (docs, GitHub) no son "entrar al juego".
      if (role === "link") {
        const href = await el.getAttribute("href").catch(() => null);
        if (href && /^https?:\/\//.test(href) && new URL(href).host !== new URL(page.url()).host) continue;
      }
      const ok = await el.click({ timeout: 3000 }).then(() => true, () => false);
      if (ok) return name || String(label);
    }
  }
  return null;
}

async function clickText(page: Page, label: RegExp) {
  for (const loc of [page.getByRole("button", { name: label }), page.getByRole("link", { name: label }), page.getByText(label)]) {
    const el = loc.first();
    if (!(await el.isVisible().catch(() => false))) continue;
    if (await el.click({ timeout: 3000 }).then(() => true, () => false)) return true;
  }
  return false;
}

/** Corre la receta de un juego. Devuelve los hashes de las capturas que sacó. */
async function runRecipe(page: Page, steps: Step[], dir: string, report: Report, seen: Set<string>) {
  let n = 2;
  for (const step of steps) {
    if ("click" in step) {
      report.steps.push(`click ${step.click}: ${(await clickText(page, step.click)) ? "ok" : "no encontrado"}`);
    } else if ("clickAt" in step) {
      const size = page.viewportSize()!;
      await page.mouse.click(size.width * step.clickAt[0], size.height * step.clickAt[1]);
      report.steps.push(`clickAt ${step.clickAt.join(",")}`);
    } else if ("press" in step) {
      await page.keyboard.press(step.press).catch(() => {});
      report.steps.push(`press ${step.press}`);
    } else if ("hold" in step) {
      await page.keyboard.down(step.hold[0]).catch(() => {});
      await page.waitForTimeout(step.hold[1]);
      await page.keyboard.up(step.hold[0]).catch(() => {});
      report.steps.push(`hold ${step.hold[0]}`);
    } else if ("wait" in step) {
      await page.waitForTimeout(step.wait);
    } else {
      const name = `wide-${n}.jpg`;
      const hash = await shoot(page, path.join(dir, name));
      if (seen.has(hash)) await rm(path.join(dir, name), { force: true });
      else {
        seen.add(hash);
        report.shots.push(name);
        n++;
      }
    }
  }
}

async function captureGame(browser: Browser, game: GameManifest): Promise<Report> {
  const dir = path.join(OUT, game.id);
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  const report: Report = {
    id: game.id,
    url: captureUrl(game),
    ok: false,
    httpStatus: null,
    frameBlocked: false,
    pageTitle: "",
    shots: [],
    entered: null,
    steps: [],
    error: null,
  };

  // --- escritorio 16:9
  const wide = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    locale: "es-AR",
    colorScheme: "dark",
    reducedMotion: "no-preference",
  });
  try {
    const page = await wide.newPage();
    // Si el juego abre popups (wallets), se cierran: no se conecta nada.
    wide.on("page", (p) => p !== page && p.close().catch(() => {}));
    page.on("dialog", (d) => d.dismiss().catch(() => {}));
    const res = await page.goto(report.url, { waitUntil: "load", timeout: NAV_TIMEOUT });
    report.httpStatus = res?.status() ?? null;
    report.frameBlocked = res ? frameBlocked(res.headers()) : false;
    await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {});
    await page.waitForTimeout(SETTLE_MS);
    await dismissBanners(page);
    report.pageTitle = (await page.title().catch(() => "")).slice(0, 120);
    if (BEFORE_FIRST[game.id]) await runRecipe(page, BEFORE_FIRST[game.id], dir, report, new Set());

    const first = await shoot(page, path.join(dir, "wide-1.jpg"));
    report.shots.push("wide-1.jpg");

    const recipe = RECIPES[game.id];
    if (recipe) {
      await runRecipe(page, recipe, dir, report, new Set([first]));
    } else {
      // Sin receta: un paso más adentro. Primero un botón de entrada sin
      // wallet; si no hay, un scroll (landings); si no, el mismo cuadro más tarde.
      report.entered = await tryEnter(page);
      if (!report.entered) {
        const scrollable = await page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight * 1.5);
        if (scrollable) await page.mouse.wheel(0, 720);
      }
      await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
      await page.waitForTimeout(report.entered ? SETTLE_MS : 5000);
      const second = await shoot(page, path.join(dir, "wide-2.jpg"));
      if (second === first) await rm(path.join(dir, "wide-2.jpg"), { force: true });
      else report.shots.push("wide-2.jpg");
    }
    report.ok = (report.httpStatus ?? 0) < 400;
  } catch (e) {
    report.error = e instanceof Error ? e.message.split("\n")[0] : String(e);
  } finally {
    await wide.close();
  }

  // --- celular 3:4 (para las cards de la tienda)
  const tall = await browser.newContext({
    viewport: { width: 480, height: 640 },
    deviceScaleFactor: 1.5,
    isMobile: true,
    hasTouch: true,
    locale: "es-AR",
    colorScheme: "dark",
  });
  try {
    const page = await tall.newPage();
    tall.on("page", (p) => p !== page && p.close().catch(() => {}));
    page.on("dialog", (d) => d.dismiss().catch(() => {}));
    await page.goto(report.url, { waitUntil: "load", timeout: NAV_TIMEOUT });
    await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {});
    await page.waitForTimeout(SETTLE_MS);
    await dismissBanners(page);
    if (BEFORE_FIRST[game.id]) await runRecipe(page, BEFORE_FIRST[game.id], dir, report, new Set());
    await shoot(page, path.join(dir, "tall.jpg"));
    report.shots.push("tall.jpg");
  } catch (e) {
    report.error ??= e instanceof Error ? e.message.split("\n")[0] : String(e);
  } finally {
    await tall.close();
  }

  console.log(`${report.ok ? "ok " : "ERR"} ${game.id.padEnd(20)} ${report.httpStatus ?? "-"} ${report.shots.join(",")}${report.entered ? ` (entró: ${report.entered})` : ""}${report.steps.length ? ` [${report.steps.join("; ")}]` : ""}${report.error ? ` · ${report.error}` : ""}`);
  return report;
}

async function main() {
  const only = process.argv.slice(2);
  const targets = only.length ? games.filter((g) => only.includes(g.id)) : games;
  if (targets.length === 0) throw new Error(`Ningún juego coincide con: ${only.join(", ")}`);

  const browser = await chromium.launch({
    channel: process.env.CAPTURE_CHANNEL || undefined,
    // Un Chromium ya instalado, si el de esta versión de Playwright no está.
    executablePath: process.env.CAPTURE_EXECUTABLE || undefined,
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--mute-audio"],
  });

  const queue = [...targets];
  const reports: Report[] = [];
  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, queue.length) }, async () => {
      for (let game = queue.shift(); game; game = queue.shift()) {
        reports.push(await captureGame(browser, game));
      }
    }),
  );
  await browser.close();

  reports.sort((a, b) => a.id.localeCompare(b.id));
  await writeFile(path.join(ROOT, "screens-report.json"), JSON.stringify(reports, null, 2) + "\n");
  console.log(`\n${reports.filter((r) => r.ok).length}/${reports.length} juegos capturados.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
