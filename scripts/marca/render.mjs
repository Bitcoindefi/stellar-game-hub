/**
 * Dibuja la imagen para compartir (public/og.jpg) y los íconos de la app con la
 * letra, la cinta y las tapas del hub. Necesita Playwright con Chromium:
 *
 *   node scripts/marca/render.mjs
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const ROOT = path.resolve(import.meta.dirname, "../..");
const data = (file, type) => `data:${type};base64,${readFileSync(path.join(ROOT, file)).toString("base64")}`;

const { legal } = JSON.parse(readFileSync(path.join(ROOT, "contracts/vectors/2048.json"), "utf8"));
const run = legal.find((r) => r.name === "marathon, 200 moves");
const moves = [...Buffer.from(run.moves, "hex")].flatMap((byte) => [0, 2, 4, 6].map((bit) => (byte >> bit) & 3));

/** La cinta, con las jugadas de la partida de muestra (ver components/daily/Tape.tsx). */
function tape(rows, pitch) {
  const track = [0.35, 0.85, 0.65, 0.15];
  return moves
    .slice(40, 40 + rows)
    .map((move, i) => `<circle cx="${track[move] * 5 * pitch}" cy="${(i + 0.5) * pitch}" r="${pitch * 0.34}"/><circle cx="${2.5 * pitch}" cy="${(i + 0.5) * pitch}" r="${pitch * 0.09}"/>`)
    .join("");
}

const style = `@font-face{font-family:S;src:url(${data("src/app/fonts/sacabocado.woff2", "font/woff2")})}*{margin:0;box-sizing:border-box}body{background:#0d2f38;color:#f6f2e6;font-family:S;text-rendering:geometricPrecision;overflow:hidden}`;

const og = `<style>${style}
.win{position:absolute;left:56px;top:286px;width:560px;height:344px;border-radius:18px 18px 0 0;overflow:hidden;box-shadow:inset 0 8px 0 #041419}
.win img{width:100%;height:100%;object-fit:cover;display:block;border-top:7px solid #041419}
</style><body style="width:1200px;height:630px;position:relative">
<h1 style="font-size:104px;line-height:.98;font-weight:400;position:absolute;left:52px;top:48px;width:860px">An arcade with no coin slot</h1>
<div class="win"><img src="${data("public/covers/human-vs-bots.webp", "image/webp")}"></div>
<div class="win" style="left:640px;width:270px"><img src="${data("public/covers/pingus.svg", "image/svg+xml")}" style="object-position:62% 50%"></div>
<svg style="position:absolute;left:950px;top:0" width="190" height="630"><rect width="190" height="630" fill="#fdda24"/><g fill="#0d2f38">${tape(17, 38)}</g></svg>
<svg style="position:absolute;left:930px;top:328px" width="230" height="62"><rect width="230" height="62" rx="31"/><g transform="translate(${20 + [0.35, 0.85, 0.65, 0.15][moves[49]] * 190} 33)"><circle r="22" fill="#fdda24"/><path d="M0-13 12 1H4.4V13H-4.4V1H-12Z" transform="rotate(${[0, 90, 180, -90][moves[49]]})"/></g></svg>
</body>`;

const mark = (size, pad) => {
  const k = size / 32;
  const inner = 32 - pad * 2;
  return `<style>*{margin:0}</style><svg width="${size}" height="${size}" viewBox="0 0 32 32"><rect width="32" height="32" fill="#0d2f38"/><g transform="translate(${pad} ${pad}) scale(${inner / 32})"><circle cx="14.5" cy="17.5" r="12.5" fill="#f6f2e6"/><path d="M8 21.2 21 13.8" stroke="#0d2f38" stroke-width="4.6" stroke-linecap="round"/><circle cx="28" cy="5" r="3.4" fill="#fdda24"/></g></svg><!--${k}-->`;
};

const browser = await chromium.launch({ executablePath: process.env.CAPTURE_EXECUTABLE || undefined });
async function shoot(html, width, height, file, options = {}) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.setContent(html);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(ROOT, file), ...options });
  await page.close();
  console.log(file);
}
await shoot(og, 1200, 630, "public/og.jpg", { type: "jpeg", quality: 86 });
await shoot(mark(192, 3.4), 192, 192, "public/icons/icon-192.png");
await shoot(mark(512, 3.4), 512, 512, "public/icons/icon-512.png");
await shoot(mark(512, 7), 512, 512, "public/icons/icon-maskable-512.png");
await shoot(mark(180, 4), 180, 180, "src/app/apple-icon.png");
await browser.close();
