/**
 * Graba los planos de un tráiler. Lo llama scripts/record-trailers.ts, uno por
 * juego: `node scripts/trailers/record.mjs <encargo.json>`.
 *
 * Va aparte y en JavaScript sin dependencias del repo porque tiene que correr
 * donde esté el navegador con placa de video: en WSL, eso es el Node de
 * Windows (ver README.es.md, "Tráilers").
 *
 * Mientras graba, el reloj del juego lo mueve este script: avanza lo que dura
 * un cuadro, saca la foto y recién ahí avanza otro. Así el video sale parejo
 * aunque la máquina esté ocupada, y lo que se ve es el juego tal cual corre.
 * Con `sound` en el encargo graba la versión larga del guion (`plan.full`) y deja
 * además lo que sonó en cada plano (ver sound.mjs).
 * Nunca conecta wallets, firma ni manda nada.
 */
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { RATE, soundClock, wav } from "./sound.mjs";

const job = JSON.parse(await readFile(process.argv[2], "utf8"));
const { chromium } = createRequire(import.meta.url)(job.playwright);

const FPS = 30;
/** Con sonido, cada plano sigue sonando un poco después de su último cuadro: con eso se funden los cortes. */
const TAIL = 500;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Con placa de video real. Sin una, Chrome cae solo al dibujo por procesador. */
const GPU_ARGS = ["--enable-gpu", "--ignore-gpu-blocklist", ...(process.platform === "win32" ? ["--use-angle=d3d11"] : [])];

/**
 * Dentro de la página: mueve `ms` las animaciones de CSS, que no miran el reloj
 * de JavaScript. Una que recién aparece arranca de cero.
 */
function moveAnimations({ ms, first }) {
  const held = (window.__held ??= new Set());
  for (const animation of document.getAnimations()) {
    // Las que siguen al desplazamiento de la página no dependen del reloj.
    if (animation.playState === "finished" || animation.timeline !== document.timeline) continue;
    let at = Number(animation.currentTime ?? 0);
    if (!held.has(animation)) {
      held.add(animation);
      animation.pause();
      if (!first) at = 0;
    }
    at += ms * animation.playbackRate;
    if (at >= Number(animation.effect?.getComputedTiming().endTime ?? 0)) {
      held.delete(animation);
      animation.finish();
    } else animation.currentTime = at;
  }
}

function freeAnimations() {
  for (const animation of window.__held ?? []) animation.play();
  window.__held = undefined;
}

/** Dentro de la página: la misma suerte en cada grabación, para poder rehacer la misma toma. */
function sameLuck(seed) {
  let state = seed >>> 0;
  Math.random = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** El reloj del juego y la cámara. */
class Camera {
  constructor(page, cdp, quality) {
    Object.assign(this, { page, cdp, quality, held: false, film: null });
  }

  /** El juego se queda quieto hasta que alguien avance el reloj. */
  async hold() {
    if (this.held) return;
    // El reloj sigue andando mientras se lo pide: se frena un instante más adelante, y más si la máquina está lenta.
    for (let margin = 60; ; margin *= 2) {
      const now = await this.page.evaluate(() => Date.now());
      const stopped = await this.page.clock.pauseAt(now + margin).then(() => true, (error) => {
        if (margin > 4000) throw error;
      });
      if (stopped) break;
    }
    await this.page.evaluate(moveAnimations, { ms: 0, first: true });
    this.held = true;
  }

  /** El reloj vuelve a andar solo. */
  async release() {
    if (!this.held) return;
    this.held = false;
    await this.page.evaluate(freeAnimations);
    await this.page.clock.resume();
  }

  async advance(ms) {
    const { film } = this;
    for (let left = Math.round(ms); left > 0; ) {
      // Con sonido, de a poco: la música se va escribiendo sola unos milisegundos antes de sonar.
      const next = film ? film.due - film.at : job.sound ? 40 : 250;
      const step = Math.min(left, next);
      await this.page.clock.runFor(step);
      await this.page.evaluate(moveAnimations, { ms: step, first: false });
      if (job.sound) await this.page.evaluate(() => window.__sound.catchUp());
      left -= step;
      if (!film) continue;
      film.at += step;
      if (film.at >= film.due) await this.shoot();
    }
  }

  async shoot() {
    const { film } = this;
    const { data } = await this.cdp.send("Page.captureScreenshot", { format: "jpeg", quality: this.quality, optimizeForSpeed: true });
    const file = path.join(film.dir, `${String(film.count).padStart(5, "0")}.jpg`);
    film.writes.push(writeFile(file, Buffer.from(data, "base64")));
    film.count++;
    film.due = Math.round((film.count * 1000 * film.speed) / FPS);
  }

  /** Prende la cámara. `speed` 2 saca la mitad de las fotos: se ve el doble de rápido. */
  async roll(dir, speed) {
    await this.hold();
    await rm(dir, { recursive: true, force: true });
    await mkdir(dir, { recursive: true });
    const from = job.sound ? await this.page.evaluate(() => window.__sound.mark()) : 0;
    this.film = { dir, speed, from, at: 0, due: 0, count: 0, writes: [] };
    await this.shoot();
  }

  async stop() {
    const { count, dir, from, writes } = this.film;
    this.film = null;
    await Promise.all(writes);
    if (job.sound) {
      await this.advance(TAIL);
      await writeFile(`${dir}.wav`, wav(await this.page.evaluate((from) => window.__sound.take(from), from)));
    }
    return count;
  }
}

/** Lo que recibe cada plano: la página y los gestos de un visitante cualquiera. */
function hands(page, camera, size) {
  const k = {
    page,
    /** Deja pasar tiempo del juego. Con la cámara prendida, es lo que se graba. */
    sleep: (ms) => (camera.held ? camera.advance(ms) : wait(ms)),
    /** Para ensayar rápido entre tomas: el reloj avanza todo lo que dé la máquina. */
    hold: () => camera.hold(),
    eval: (fn, arg) => page.evaluate(fn, arg),
    /** Espera a que `fn` dé algo dentro de la página. */
    async until(fn, arg, timeout = 60_000) {
      const end = Date.now() + timeout;
      for (;;) {
        const value = await page.evaluate(fn, arg);
        if (value) return value;
        if (Date.now() > end) throw new Error(`No pasó en ${timeout / 1000} s: ${String(fn).slice(0, 80)}`);
        await k.sleep(50);
        if (camera.held) await wait(5);
      }
    },
    /**
     * Toca lo que diga `name`, o lo que elija si es un selector de CSS. Busca y
     * toca a mano: con el reloj frenado, las esperas de Playwright no terminan.
     */
    async click(name, timeout = 15_000) {
      const target = typeof name === "string" ? page.locator(name) : page.getByRole("button", { name }).or(page.getByRole("link", { name })).or(page.getByText(name));
      for (const end = Date.now() + timeout; Date.now() < end; await k.sleep(50)) {
        for (const handle of await target.elementHandles()) {
          if (!(await handle.isVisible())) continue;
          await handle.evaluate((el) => el.scrollIntoViewIfNeeded());
          const box = await handle.boundingBox();
          await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
          return;
        }
      }
      throw new Error(`No hay nada que diga ${name}`);
    },
    /** Toca un punto, en fracciones de la pantalla. */
    clickAt: (x, y, options) => page.mouse.click(size.width * x, size.height * y, options),
    /** Lleva el mouse a un punto en `ms`. */
    async moveTo(x, y, ms = 0) {
      const from = k.mouse ?? { x: 0.5, y: 0.5 };
      const steps = Math.max(1, Math.round(ms / 33));
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const ease = t * t * (3 - 2 * t);
        await page.mouse.move(size.width * (from.x + (x - from.x) * ease), size.height * (from.y + (y - from.y) * ease));
        if (ms) await k.sleep(ms / steps);
      }
      k.mouse = { x, y };
    },
    key: (name) => page.keyboard.press(name),
    async press(name, ms) {
      await page.keyboard.down(name);
      await k.sleep(ms);
      await page.keyboard.up(name);
    },
    /** Los mismos pasos que usan las capturas (`CaptureStep` en src/lib/games/types.ts). */
    async steps(list) {
      for (const step of list) {
        if ("click" in step) await k.click(new RegExp(step.click, "i"), 2000).catch(() => console.log(`  no hay nada que diga ${step.click}`));
        else if ("clickAt" in step) await k.clickAt(...step.clickAt);
        else if ("press" in step) await k.key(step.press);
        else if ("hold" in step) await k.press(...step.hold);
        else if ("wait" in step) await k.sleep(step.wait);
      }
    },
    /** Una foto suelta, para ajustar un plano. */
    snap: (name) => page.screenshot({ path: path.join(job.out, `${name}.jpg`), type: "jpeg", quality: 85, timeout: 60_000 }),
  };
  return k;
}

async function openGame(browser, plan, scale) {
  const size = plan.viewport ?? { width: 1280, height: 720 };
  const context = await browser.newContext({
    viewport: size,
    deviceScaleFactor: scale,
    locale: "en-US",
    colorScheme: "dark",
    reducedMotion: "no-preference",
    ...plan.context,
  });
  const page = await context.newPage();
  // Un popup sería una wallet: se cierra. Lo mismo con los avisos del navegador.
  context.on("page", (other) => other !== page && other.close().catch(() => {}));
  page.on("dialog", (dialog) => dialog.dismiss().catch(() => {}));
  page.on("pageerror", (error) => console.log(`  error del juego: ${String(error).slice(0, 200)}`));
  await page.clock.install();
  await page.addInitScript(sameLuck, plan.seed ?? 1);
  if (job.sound) await page.addInitScript(soundClock, { rate: RATE, most: plan.most ?? 480 });
  const camera = new Camera(page, await context.newCDPSession(page), scale > 1 ? 85 : 92);
  const k = hands(page, camera, size);
  if (plan.before) await plan.before(k);
  await page.goto(plan.url ?? job.url, { waitUntil: "load", timeout: 90_000 });
  if (plan.open) await plan.open(k);
  return { context, camera, k, scale };
}

/** La placa del final: el nombre del juego y un triángulo de jugar, en los colores del juego. */
async function drawPlate(browser, plan) {
  const { title = job.title, paper = job.cover.from, ink = "#ffffff", accent = job.cover.to, font = '"Segoe UI", system-ui, sans-serif', weight = 800 } = plan.close ?? {};
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.setContent(`<!doctype html><style>
    body { margin: 0; width: 1280px; height: 720px; background: ${paper}; color: ${ink}; font: ${weight} 300px/0.92 ${font}; letter-spacing: -0.04em }
    h1 { position: absolute; left: 64px; top: 48px; width: 1152px; margin: 0; font: inherit; text-wrap: balance }
    svg { position: absolute; right: 64px; bottom: 64px; width: 148px; height: 148px; fill: ${accent} }
  </style><h1></h1><svg viewBox="0 0 24 24"><path d="M2 0l22 12L2 24z"/></svg>`);
  await page.evaluate((text) => {
    const h1 = document.querySelector("h1");
    h1.textContent = text;
    // Lo más grande que entre: que ninguna palabra se salga y que quede lugar para el triángulo.
    for (let px = 300; px > 60 && (h1.scrollWidth > h1.clientWidth || h1.offsetHeight > 470); px -= 4) document.body.style.fontSize = `${px}px`;
  }, title);
  await page.screenshot({ path: path.join(job.out, "plate.png") });
  await page.close();
}

const { plan: written } = job.plan ? await import(pathToFileURL(job.plan).href) : { plan: job.fallback };
const plan = job.sound ? { ...written, ...written.full } : written;
const browser = await chromium.launch({
  executablePath: job.chrome || undefined,
  headless: true,
  args: [...GPU_ARGS, "--mute-audio", "--autoplay-policy=no-user-gesture-required", "--hide-scrollbars", ...(plan.args ?? [])],
});

try {
  await mkdir(job.out, { recursive: true });
  await drawPlate(browser, plan);
  let game = null;
  for (const shot of plan.shots) {
    if (job.only?.length && !job.only.includes(shot.name) && !shot.always) continue;
    // Más píxeles por punto sólo en los planos de cerca.
    const scale = shot.scale ?? plan.scale ?? 1;
    if (!game || shot.fresh || game.scale !== scale) {
      await game?.context.close();
      game = await openGame(browser, { ...plan, ...shot.fresh }, scale);
    }
    const { camera, k } = game;
    if (shot.ready) {
      await camera.release();
      await shot.ready(k);
    }
    const from = Date.now();
    await camera.roll(path.join(job.out, shot.name), shot.speed ?? 1);
    if (shot.play) await shot.play(k);
    else if (shot.steps) await k.steps(shot.steps);
    const missing = Math.round((shot.seconds + (shot.from ?? 0)) * FPS) - camera.film.count;
    if (missing > 0) await k.sleep((missing * 1000 * (shot.speed ?? 1)) / FPS);
    const count = await camera.stop();
    await writeFile(path.join(job.out, `${shot.name}.json`), JSON.stringify({ count }));
    console.log(`  ${shot.name}: ${(count / FPS).toFixed(1)} s de video en ${((Date.now() - from) / 1000).toFixed(0)} s`);
  }
  await game?.context.close();
} finally {
  await browser.close();
}
