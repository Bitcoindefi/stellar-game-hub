/**
 * Comprueba las librerías que el servidor MCP le da a un agente para copiar
 * (src/lib/gamedev/ready-libraries.ts).
 *
 *   pnpm check:libraries            # necesita red y Chromium
 *   pnpm check:libraries rapier     # una sola
 *   CAPTURE_EXECUTABLE=/ruta pnpm check:libraries   # con un Chromium que ya tengas
 *
 * Baja cada archivo de su versión fija, compara el peso con el declarado, y corre
 * el ejemplo tal cual se entrega, en una página con la CSP de los juegos subidos
 * (src/lib/studio/serve.ts). Falla si hay un error, si la CSP corta algo o si el
 * ejemplo no hace lo que dice. No guarda nada en el disco.
 */
import http from "node:http";
import { chromium, type Browser } from "playwright";
import { READY_LIBRARIES, importMapOf, libraryFileUrl, withNeeds, type ReadyLibrary } from "../src/lib/gamedev/ready-libraries";
import { gameCsp } from "../src/lib/studio/serve";

const PORT = Number(process.env.PORT ?? 4480);
const ORIGIN = `http://juegos.localhost:${PORT}`;

/** Qué tiene que ser cierto un rato después. Se agrega al final del ejemplo, así ve sus variables. */
const PROBES: Record<string, string> = {
  threejs: "box.rotation.y > 0.2 && renderer.info.render.triangles === 12",
  playcanvas: "box.getEulerAngles().x !== 0 && app.stats.frame.fps >= 0",
  phaser: "game.scene.scenes[0].player.y > 100",
  pixijs: "star.rotation > 0.1 && star.x > 0",
  littlejs: "angle > 0.2",
  rapier: "ball.translation().y < 0.7 && ball.translation().y > 0.5",
  rapier2d: "ball.translation().y < 0.7 && ball.translation().y > 0.5",
  "camera-controls": "camera.position.length() < 4.5 && renderer.info.render.triangles === 12",
  postprocessing: "composer.passes.length === 2 && renderer.info.programs.length > 2",
  zzfx: "ZZFX.audioContext.state === 'running'",
  animejs: "Math.abs(bar.getBoundingClientRect().width / document.body.clientWidth - 0.6) < 0.02",
  nipplejs: "move.x > 0.4 && move.y > 0.3",
};

const bodies = new Map<string, Promise<Buffer>>();
async function fetchFile(url: string): Promise<Buffer> {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
      if (!response.ok) throw new Error(`${response.status} ${url}`);
      return Buffer.from(await response.arrayBuffer());
    } catch (e) {
      if (attempt === 4) throw e;
      await new Promise((resolve) => setTimeout(resolve, attempt * 500));
    }
  }
}
const fileOf = (url: string) => bodies.get(url) ?? bodies.set(url, fetchFile(url)).get(url)!;

function pageOf(library: ReadyLibrary): string {
  const imports = importMapOf(library);
  return `<!doctype html><html><head><meta charset="utf-8"><title>${library.name}</title><style>html,body{margin:0;height:100%;overflow:hidden}</style>
${imports ? `<script type="importmap">${JSON.stringify({ imports })}</script>` : ""}</head><body><script type="module" src="main.js"></script></body></html>`;
}

const asked = process.argv.slice(2);
const libraries = READY_LIBRARIES.filter((l) => asked.length === 0 || asked.includes(l.id));
if (libraries.length === 0) throw new Error(`Ninguna se llama así. Hay: ${READY_LIBRARIES.map((l) => l.id).join(", ")}`);

const server = http.createServer(async (request, response) => {
  const [, id, ...rest] = new URL(request.url!, ORIGIN).pathname.split("/");
  const library = READY_LIBRARIES.find((l) => l.id === id);
  const path = rest.join("/") || "index.html";
  const send = (type: string, body: string | Buffer) =>
    response
      .writeHead(200, { "Content-Type": type, "Content-Security-Policy": gameCsp(ORIGIN, `/${id}/`, null), "Access-Control-Allow-Origin": "*", "X-Content-Type-Options": "nosniff" })
      .end(body);
  if (!library) return void response.writeHead(404).end();
  if (path === "index.html") return void send("text/html; charset=utf-8", pageOf(library));
  if (path === "main.js") return void send("text/javascript; charset=utf-8", `${library.code}\n;window.__probe = () => ${PROBES[id]};`);
  const owner = withNeeds(library).find((l) => l.files.some((f) => f.to === path));
  const file = owner?.files.find((f) => f.to === path);
  if (!owner || !file) return void response.writeHead(404).end();
  send("text/javascript; charset=utf-8", await fileOf(libraryFileUrl(owner, file.from)));
});
/** Los problemas de una, o nada si anda. */
async function check(browser: Browser, library: ReadyLibrary): Promise<string[]> {
  const problems: string[] = [];
  try {
    for (const file of library.files) {
      const { length } = await fileOf(libraryFileUrl(library, file.from));
      if (length !== file.bytes) problems.push(`${file.from} pesa ${length} y la lista dice ${file.bytes}`);
    }
    // Lo que ya está en memoria no cuenta en la espera de la página.
    for (const l of withNeeds(library)) for (const f of l.files) await fileOf(libraryFileUrl(l, f.from));
    const page = await browser.newPage({ viewport: { width: 400, height: 300 } });
    page.on("pageerror", (e) => problems.push(`error: ${e.message.slice(0, 200)}`));
    page.on("console", (m) => m.type() === "error" && problems.push(`consola: ${m.text().slice(0, 200)}`));
    page.on("request", (r) => !/^(?:data|blob):/.test(r.url()) && !r.url().startsWith(ORIGIN) && problems.push(`pidió ${r.url()}`));
    await page.goto(`${ORIGIN}/${library.id}/index.html`, { waitUntil: "load" });
    await page.waitForFunction("typeof window.__probe === 'function'", undefined, { timeout: 15_000 });
    // Un dedo que aprieta y arrastra hacia arriba a la derecha: lo que esperan el sonido y el joystick.
    await page.mouse.move(80, 220);
    await page.mouse.down();
    await page.mouse.move(130, 180, { steps: 6 });
    await page.waitForFunction("window.__probe()", undefined, { timeout: 12_000 }).catch(() => problems.push("el ejemplo no hizo lo que tenía que hacer"));
    await page.close();
  } catch (e) {
    problems.push(String(e).slice(0, 300));
  }
  return [...new Set(problems)];
}

async function main() {
  await new Promise<void>((resolve) => server.listen(PORT, resolve));
  const browser = await chromium.launch({ executablePath: process.env.CAPTURE_EXECUTABLE || undefined, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--autoplay-policy=user-gesture-required"] });
  const queue = [...libraries];
  let failed = 0;
  const work = async () => {
    for (let library = queue.shift(); library; library = queue.shift()) {
      const problems = await check(browser, library);
      if (problems.length > 0) failed++;
      console.log(`${problems.length === 0 ? "bien " : "MAL  "} ${library.id} ${library.version}${problems.map((p) => `\n       ${p}`).join("")}`);
    }
  };
  await Promise.all([work(), work(), work()]);
  await browser.close();
  server.close();
  console.log(failed === 0 ? `\nLas ${libraries.length} andan con la CSP del hub.` : `\n${failed} con problemas.`);
  process.exit(failed === 0 ? 0 : 1);
}

void main();
