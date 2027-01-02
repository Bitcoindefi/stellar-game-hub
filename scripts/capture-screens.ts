import { chromium } from "playwright";
import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
const notes: string[] = [];
const sh = (name: string, c: string) => { const r = spawnSync("bash", ["-c", c], { encoding: "utf8", maxBuffer: 1e8 }); notes.push(`== ${name}: ${r.status === 0 ? "BIEN" : "FALLA"}\n${(r.stdout + r.stderr).split("\n").slice(r.status === 0 ? -10 : -80).join("\n")}`); };
async function main() {
  sh("restaurar", "cp scripts/capture-original.txt scripts/capture-screens.ts");
  sh("lint", "pnpm lint"); sh("tests", "pnpm test"); sh("typecheck", "pnpm typecheck"); sh("build", "pnpm build");
  const hub = spawn("pnpm", ["start"], { stdio: "ignore", detached: true }); await new Promise((r) => setTimeout(r, 4000));
  // El sitio publicado se simula: su dirección apunta a este servidor y el script de Vercel es uno de prueba que anota las visitas.
  const browser = await chromium.launch();
  for (const [host, gpc] of [["stellargame.vercel.app", false], ["stellargame.vercel.app", true], ["otro.vercel.app", false]] as const) {
    const context = await browser.newContext({ locale: "es-AR", serviceWorkers: "block" }); const page = await context.newPage(); const sent: string[] = []; const errors: string[] = [];
    if (gpc) await page.addInitScript("Object.defineProperty(Navigator.prototype, 'globalPrivacyControl', { get: () => true })");
    page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 150)); });
    await context.route("**/*", async (route) => {
      const u = new URL(route.request().url());
      if (u.hostname !== host) return route.abort();
      if (u.pathname === "/_vercel/insights/script.js") return route.fulfill({ contentType: "application/javascript", body: `(()=>{let f=x=>x;(window.vaq||[]).forEach(a=>{if(a[0]==="beforeSend")f=a[1]});const s=()=>{const v=f({type:"pageview",url:location.href});if(v)fetch("/_vercel/insights/view",{method:"POST",body:v.url})};const p=history.pushState;history.pushState=function(){p.apply(this,arguments);s()};s()})()` });
      if (u.pathname === "/_vercel/insights/view") { sent.push(route.request().postData() ?? ""); return route.fulfill({ status: 200, body: "" }); }
      const r = await route.fetch({ url: `http://127.0.0.1:3000${u.pathname}${u.search}`, maxRedirects: 0 }); return route.fulfill({ response: r });
    });
    await page.goto(`https://${host}/es?utm=secreto#x`); await page.waitForTimeout(3000);
    notes.push(`señal en la portada: ${await page.evaluate("String(navigator.globalPrivacyControl)")}`);
    // De la portada nueva al juego: el botón grande, volver, y un juego de los estantes.
    const jugar = page.locator('a.btn-primary[href*="/play/"]').first(); const grande = await jugar.getAttribute("href"); await jugar.click(); await page.waitForURL(/\/play\//); await page.waitForTimeout(2500);
    await page.goBack(); await page.waitForTimeout(2000);
    const chico = page.locator('main a[href*="/play/"]:not(.btn-primary)').first(); const hay = await chico.count(); let otro = "no hay"; if (hay) { otro = (await chico.getAttribute("href")) ?? ""; await chico.scrollIntoViewIfNeeded(); await chico.click(); await page.waitForURL(/\/play\//); await page.waitForTimeout(2500); }
    notes.push(`portada: grande ${grande} estante ${otro}`);
    await page.goto(`https://${host}/es/jams`); await page.waitForTimeout(2000);
    await page.goto(`https://${host}/es/explorar?q=secreto`); await page.waitForTimeout(2000);
    await page.goto(`https://${host}/es/play/2048`); await page.waitForTimeout(2500);
    await page.getByRole("button", { name: "Otro juego" }).click(); await page.locator("dialog li a").first().click(); await page.waitForTimeout(2500);
    notes.push(`visitas ${host} gpc=${gpc}: ${JSON.stringify(sent)} errores ${JSON.stringify([...new Set(errors)].slice(0, 4))}`); await context.close();
  }
  await browser.close(); if (hub.pid) process.kill(-hub.pid);
  mkdirSync("public/screens/_prueba", { recursive: true }); writeFileSync("public/screens/_prueba/notas.txt", notes.join("\n")); process.exit(0);
}
void main();
