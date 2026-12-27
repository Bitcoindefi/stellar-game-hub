import { chromium, type ConsoleMessage } from "playwright";

/**
 * Un robot que abre un juego en revisión durante 20 segundos y cuenta qué hizo:
 * errores, pedidos frenados por el encierro, si dibuja algo y si se mueve. Toca
 * unas teclas y hace unos clics, como cualquiera que lo abre por primera vez. No
 * decide nada: es lo que mira quien revisa antes de jugarlo.
 */
const SECONDS = 20;
const KEYS = ["Space", "Enter", "ArrowRight", "ArrowUp", "ArrowLeft", "ArrowDown"];

export async function watchGame(url: string, hub: string) {
  const browser = await chromium.launch({ executablePath: process.env.CAPTURE_EXECUTABLE || undefined });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = new Set<string>();
    const blocked = new Set<string>();
    page.on("pageerror", (e) => errors.add(e.message.split("\n")[0].slice(0, 200)));
    page.on("console", (m: ConsoleMessage) => {
      const text = m.text();
      if (/Content Security Policy|Refused to|sandboxed/i.test(text)) blocked.add(text.replace(/\s+/g, " ").slice(0, 220));
      else if (m.type() === "error") errors.add(text.slice(0, 200));
    });
    const requests = new Set<string>();
    page.on("request", (r) => requests.add(new URL(r.url()).host));

    // El marco sólo se deja abrir desde el hub, así que se abre como lo hace el launcher.
    await page.goto(`${hub}/robots.txt`);
    await page.setContent(`<style>html,body,iframe{margin:0;border:0;width:100%;height:100%}</style><iframe sandbox="allow-scripts allow-same-origin allow-pointer-lock" allow="autoplay; gamepad" src="${url}"></iframe>`);
    await page.waitForTimeout(4000);
    const first = await page.screenshot({ path: "studio-check-1.png" });
    for (let i = 0; i < SECONDS - 6; i++) {
      if (i % 3 === 0) await page.mouse.click(320 + ((i * 97) % 640), 180 + ((i * 53) % 360));
      await page.keyboard.press(KEYS[i % KEYS.length]);
      await page.waitForTimeout(950);
    }
    const last = await page.screenshot({ path: "studio-check-2.png" });

    const game = page.frames().find((f) => f.url().includes("/community/") && !f.url().includes("/_sgh/"));
    const seen = await game
      ?.evaluate(() => ({ text: document.body?.innerText.trim().slice(0, 120) ?? "", canvas: document.querySelectorAll("canvas").length, title: document.title }))
      .catch(() => null);
    console.log(`Abrió: ${game && seen ? "sí" : "no"}${seen ? `. Título: "${seen.title}". Lienzos: ${seen.canvas}. Texto: "${seen.text.replace(/\s+/g, " ")}"` : ""}`);
    console.log(`Cambió la pantalla después de jugar: ${first.equals(last) ? "no" : "sí"}. Capturas: studio-check-1.png y studio-check-2.png`);
    console.log(`Pidió archivos a: ${[...requests].join(", ")}`);
    console.log(errors.size ? "Errores:" : "Sin errores.");
    for (const e of [...errors].slice(0, 10)) console.log(`  ${e}`);
    if (blocked.size) console.log("El encierro frenó:");
    for (const b of [...blocked].slice(0, 10)) console.log(`  ${b}`);
  } finally {
    await browser.close();
  }
}
