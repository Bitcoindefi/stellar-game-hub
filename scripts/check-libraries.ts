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
import { chromium, type Browser } from "playwright";
import { READY_LIBRARIES, importMapOf, libraryFileUrl, withNeeds, type ReadyLibrary } from "../src/lib/gamedev/ready-libraries";
import { gameCsp } from "../src/lib/studio/serve";

/** No existe: todo lo que se pide ahí sale de la memoria. */
const ORIGIN = "https://juegos.test";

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
  const importMap = imports ? `<script type="importmap">${JSON.stringify({ imports })}</script>` : "";
  return `<!doctype html><html><head><meta charset="utf-8"><title>${library.name}</title><style>html,body{margin:0;height:100%;overflow:hidden}</style>
${importMap}</head><body><script type="module" src="main.js"></script></body></html>`;
}

const asked = process.argv.slice(2);
const libraries = READY_LIBRARIES.filter((l) => asked.length === 0 || asked.includes(l.id));
if (libraries.length === 0) throw new Error(`Ninguna se llama así. Hay: ${READY_LIBRARIES.map((l) => l.id).join(", ")}`);

type Served = { type: string; body: string | Buffer };

/** Lo que hay en cada dirección de la carpeta de una librería, o null. */
async function serve(library: ReadyLibrary, path: string): Promise<Served | null> {
  if (path === "index.html") return { type: "text/html; charset=utf-8", body: pageOf(library) };
  const type = "text/javascript; charset=utf-8";
  if (path === "main.js") return { type, body: [library.code, `;window.__probe = () => ${PROBES[library.id]};`].join("\n") };
  for (const owner of withNeeds(library)) {
    const file = owner.files.find((f) => f.to === path);
    if (file) return { type, body: await fileOf(libraryFileUrl(owner, file.from)) };
  }
  return null;
}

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
    // Nada sale a la red: lo que no es de la carpeta se corta y se anota.
    const folder = `${ORIGIN}/${library.id}/`;
    const headers = { "Content-Security-Policy": gameCsp(ORIGIN, `/${library.id}/`, null), "Access-Control-Allow-Origin": "*", "X-Content-Type-Options": "nosniff" };
    await page.route("**/*", async (route) => {
      const url = route.request().url();
      const found = url.startsWith(folder) ? await serve(library, url.slice(folder.length)) : null;
      if (found) return route.fulfill({ body: found.body, headers: { ...headers, "Content-Type": found.type } });
      problems.push(`pidió ${url}`);
      return route.abort();
    });
    await page.goto(`${folder}index.html`, { waitUntil: "load" });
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
  const browser = await chromium.launch({ executablePath: process.env.CAPTURE_EXECUTABLE || undefined, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--autoplay-policy=user-gesture-required"] });
  const queue = [...libraries];
  let failed = 0;
  const work = async () => {
    for (let library = queue.shift(); library; library = queue.shift()) {
      const problems = await check(browser, library);
      if (problems.length > 0) failed++;
      console.log([`${problems.length === 0 ? "bien" : "MAL "} ${library.id} ${library.version}`, ...problems].join("\n       "));
    }
  };
  await Promise.all([work(), work(), work()]);
  await browser.close();
  console.log(failed === 0 ? `\nLas ${libraries.length} andan con la CSP del hub.` : `\n${failed} con problemas.`);
  process.exit(failed === 0 ? 0 : 1);
}

void main();
