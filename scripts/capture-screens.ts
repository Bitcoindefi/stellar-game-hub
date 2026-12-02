/**
 * Saca capturas reales de cada juego del catálogo.
 *
 *   pnpm capture:screens            # todos
 *   pnpm capture:screens runa kalien # sólo esos ids
 *
 * Abre la URL de cada juego en Chromium, espera a que cargue y guarda:
 *   public/screens/<id>/wide-1.jpg   1280x720, apenas carga
 *   public/screens/<id>/wide-2.jpg   1280x720, más adentro (clic de entrada o scroll)
 *   public/screens/<id>/tall.jpg     720x960, vista de celular (para las cards)
 *
 * También escribe screens-report.json (status HTTP y si el sitio prohíbe
 * iframes), que sirve para detectar juegos caídos o que cambiaron sus headers.
 * Después de revisar las capturas, `pnpm screens:manifest` regenera
 * src/lib/games/screens.json, que es lo que lee la tienda.
 *
 * Nunca conecta wallets ni firma nada: sólo mira.
 */
import { chromium, type Browser, type Page } from "playwright";
import { createHash } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { games } from "../src/lib/games/catalog";
import type { GameManifest } from "../src/lib/games/types";

const ROOT = path.resolve(import.meta.dirname, "..");
const OUT = path.join(ROOT, "public", "screens");
const CONCURRENCY = Number(process.env.CAPTURE_CONCURRENCY ?? 4);
const SETTLE_MS = Number(process.env.CAPTURE_SETTLE_MS ?? 9000);
const NAV_TIMEOUT = 60_000;

/** Botones de "entrar al juego" que no piden wallet. Se prueba en orden. */
const ENTER_LABELS = [
  /^(play|jugar|start|empezar|comenzar)( now| game| ahora| demo| free| gratis)?$/i,
  /^(play as guest|jugar como invitado|guest|invitado|demo|try demo|practice|single ?player|vs (ai|bot|cpu)|tutorial|how to play)$/i,
  /^(enter|launch|launch app|open app|new game|nueva partida|continue|skip)$/i,
];

type Report = {
  id: string;
  url: string;
  ok: boolean;
  httpStatus: number | null;
  frameBlocked: boolean;
  pageTitle: string;
  shots: string[];
  entered: string | null;
  error: string | null;
};

function frameBlocked(headers: Record<string, string>) {
  const xfo = (headers["x-frame-options"] ?? "").toLowerCase();
  if (xfo.includes("deny") || xfo.includes("sameorigin")) return true;
  const fa = /frame-ancestors([^;]*)/i.exec(headers["content-security-policy"] ?? "")?.[1]?.trim();
  if (!fa) return false;
  return !fa.split(/\s+/).some((s) => s === "*" || s === "https:" || s.includes("stellargame.vercel.app"));
}

async function shoot(page: Page, file: string) {
  const buf = await page.screenshot({ type: "jpeg", quality: 82, animations: "allow", caret: "hide" });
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

async function captureGame(browser: Browser, game: GameManifest): Promise<Report> {
  const dir = path.join(OUT, game.id);
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  const report: Report = {
    id: game.id,
    url: game.entry,
    ok: false,
    httpStatus: null,
    frameBlocked: false,
    pageTitle: "",
    shots: [],
    entered: null,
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
    const res = await page.goto(game.entry, { waitUntil: "load", timeout: NAV_TIMEOUT });
    report.httpStatus = res?.status() ?? null;
    report.frameBlocked = res ? frameBlocked(res.headers()) : false;
    await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {});
    await page.waitForTimeout(SETTLE_MS);
    await dismissBanners(page);
    report.pageTitle = (await page.title().catch(() => "")).slice(0, 120);

    const first = await shoot(page, path.join(dir, "wide-1.jpg"));
    report.shots.push("wide-1.jpg");

    // Segunda captura: un paso más adentro. Primero un botón de entrada sin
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
    await page.goto(game.entry, { waitUntil: "load", timeout: NAV_TIMEOUT });
    await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {});
    await page.waitForTimeout(SETTLE_MS);
    await dismissBanners(page);
    await shoot(page, path.join(dir, "tall.jpg"));
    report.shots.push("tall.jpg");
  } catch (e) {
    report.error ??= e instanceof Error ? e.message.split("\n")[0] : String(e);
  } finally {
    await tall.close();
  }

  console.log(`${report.ok ? "ok " : "ERR"} ${game.id.padEnd(20)} ${report.httpStatus ?? "-"} ${report.shots.join(",")}${report.entered ? ` (entró: ${report.entered})` : ""}${report.error ? ` · ${report.error}` : ""}`);
  return report;
}

async function main() {
  const only = process.argv.slice(2);
  const targets = only.length ? games.filter((g) => only.includes(g.id)) : games;
  if (targets.length === 0) throw new Error(`Ningún juego coincide con: ${only.join(", ")}`);

  const browser = await chromium.launch({
    channel: process.env.CAPTURE_CHANNEL || undefined,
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
