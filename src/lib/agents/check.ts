import { hostsIn } from "@/lib/studio/inspect";
import { LIMITS, MB } from "@/lib/studio/limits";
import { SHIM_TAG } from "@/lib/studio/prepare";
import { contentTypeOf, extensionOf, isJunk, safePath } from "@/lib/studio/paths";

/**
 * Revisa los archivos de un juego antes de subirlo, para la herramienta
 * `check_game`. Avisa lo que en el hub lo rompería (los mismos topes, rutas y
 * tipos que revisa la subida, y lo que corta el sandbox) y lo que conviene mirar.
 *
 * Mira el texto de los archivos, no los corre: puede dejar pasar cosas y dar
 * avisos de más. Por eso sólo es un error lo que se ve sin dudas. Los textos van
 * en inglés, como todo lo que lee un agente.
 */

/** `content`: el texto del archivo. De una imagen o un audio alcanza con el tamaño. */
export type GivenFile = { path: string; content?: string; size?: number };
export type Report = { errors: string[]; warnings: string[]; bytes: number };

const MARKUP = new Set(["html", "htm"]);
const SCRIPT = new Set(["js", "mjs"]);

const encoder = new TextEncoder();
const list = (items: readonly string[], most = 5) => items.slice(0, most).join(", ") + (items.length > most ? ` and ${items.length - most} more` : "");

/** Lo que el sandbox o la CSP del hub no dejan hacer, y qué hacer en su lugar. */
const BLOCKED: readonly [RegExp, string][] = [
  [/(?<![\w.$])(?:window\.)?(?:alert|confirm|prompt)\s*\(/, "alert(), confirm() and prompt() do nothing inside the hub: draw your own message in the page."],
  [/<form\b(?![^>]*\bmethod\s*=\s*["']?dialog)[^>]*\baction\s*=/i, "Form submits are blocked inside the hub: read the fields with JavaScript."],
  [/\bgetUserMedia\s*\(/, "The camera and the microphone are blocked for games inside the hub."],
  [/\bSharedArrayBuffer\b/, "SharedArrayBuffer and WebAssembly threads don't work inside the hub: export your engine without threads."],
  [/\bnew\s+(?:WebSocket|EventSource|RTCPeerConnection)\s*\(/, "Connections to servers are blocked inside the hub: a game only reads its own files."],
];

/** Un archivo de afuera que se carga al abrir el juego. */
const REMOTE: readonly RegExp[] = [
  /<(?:script|img|audio|video|source|iframe)\b[^>]*\bsrc\s*=\s*["'](?:https?:)?\/\/[^"']+/gi,
  /<link\b(?=[^>]*\brel\s*=\s*["']?(?:stylesheet|preload|modulepreload|icon))[^>]*\bhref\s*=\s*["'](?:https?:)?\/\/[^"']+/gi,
  /@import\s+(?:url\()?\s*["']?(?:https?:)?\/\/[^"')\s;]+/gi,
  /\burl\(\s*["']?(?:https?:)?\/\/[^"')\s]+/gi,
  /\b(?:from|import)\s*\(?\s*["']https?:\/\/[^"']+/g,
  /\b(?:fetch|importScripts)\s*\(\s*["'`](?:https?:)?\/\/[^"'`]+/g,
];

/** Las direcciones que nombra un HTML en `src` y `href`, sin las de afuera. */
function localLinks(html: string): string[] {
  const found = [...html.matchAll(/<(?:script|img|audio|video|source|link|iframe)\b[^>]*?\b(?:src|href)\s*=\s*["']([^"'#?]+)[^"']*["']/gi)].map((m) => m[1].trim());
  return found.filter((link) => link && !/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(link));
}

/** Dónde cae un link relativo escrito en `from`, o null si se sale de la carpeta. */
function resolve(from: string, link: string): string | null {
  const parts = from.split("/").slice(0, -1);
  for (const part of link.split("/")) {
    if (part === "" || part === ".") continue;
    if (part !== "..") parts.push(part);
    else if (parts.pop() === undefined) return null;
  }
  try {
    return decodeURIComponent(parts.join("/"));
  } catch {
    return parts.join("/");
  }
}

/** Sin los comentarios, que nombran sitios y funciones sin usarlos. */
const withoutComments = (text: string, ext: string) =>
  MARKUP.has(ext) ? text.replace(/<!--[\s\S]*?-->/g, "") : text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[\s;{}])\/\/[^\n]*/g, "$1");

export function checkGame(given: readonly GivenFile[]): Report {
  const errors: string[] = [];
  const warnings: string[] = [];
  const junk = given.filter((f) => isJunk(f.path)).map((f) => f.path);
  if (junk.length > 0) warnings.push(`Not part of the game, leave them out: ${list(junk)}.`);
  const files = given.filter((f) => !isJunk(f.path));
  const paths = new Set(files.map((f) => f.path));
  const sizeOf = (f: GivenFile) => (f.content === undefined ? (f.size ?? 0) : encoder.encode(f.content).length);
  const bytes = files.reduce((sum, f) => sum + sizeOf(f), 0);

  // Lo mismo que revisa la subida (src/lib/studio/pack.ts), pero todo junto y no sólo lo primero.
  if (!paths.has("index.html")) errors.push("There is no index.html at the root of the folder. The hub opens that file.");
  if (paths.size !== files.length) errors.push("Two files have the same path.");
  if (files.length > LIMITS.files) errors.push(`${files.length} files: the limit is ${LIMITS.files}.`);
  if (bytes > LIMITS.buildBytes) errors.push(`${(bytes / MB).toFixed(1)} MB in total: the limit is ${LIMITS.buildBytes / MB} MB.`);
  const big = files.filter((f) => sizeOf(f) > LIMITS.fileBytes).map((f) => f.path);
  if (big.length > 0) errors.push(`Over ${LIMITS.fileBytes / MB} MB, the limit for one file: ${list(big)}.`);
  const badPaths = files.filter((f) => safePath(f.path) === null).map((f) => JSON.stringify(f.path.slice(0, 80)));
  if (badPaths.length > 0) errors.push(`Paths the hub does not accept (use letters, numbers, - and _, no leading slash, no ".."): ${list(badPaths)}.`);
  const badTypes = files.filter((f) => safePath(f.path) !== null && contentTypeOf(f.path) === null).map((f) => f.path);
  if (badTypes.length > 0) errors.push(`File types the hub does not accept: ${list(badTypes)}.`);
  const unknown = files.filter((f) => f.content === undefined && f.size === undefined).map((f) => f.path);
  if (unknown.length > 0) warnings.push(`Neither content nor size was given, so these were not checked: ${list(unknown)}.`);

  const remote = new Set<string>();
  const otherHosts = new Set<string>();
  const seen = new Set<string>();
  let hearsInput = false;
  let code = "";
  for (const { path, content } of files) {
    const ext = extensionOf(path);
    if (content === undefined || !(MARKUP.has(ext) || SCRIPT.has(ext) || ext === "css" || ext === "svg")) continue;
    const text = withoutComments(content, ext);
    code += text;
    for (const pattern of REMOTE) for (const [match] of text.matchAll(pattern)) for (const host of hostsIn(match.replace(/(["'(\s])\/\//, "$1https://"))) remote.add(`${host} (${path})`);
    for (const host of hostsIn(text)) otherHosts.add(host);
    for (const [pattern, advice] of BLOCKED) {
      if (seen.has(advice) || !pattern.test(text)) continue;
      seen.add(advice);
      warnings.push(`${path}: ${advice}`);
    }
    if (/\bpointer(?:down|move|up)\b|\btouch(?:start|move|end)\b|["']click["']|\bonclick\b|\bonpointer|\bontouch/i.test(text)) hearsInput = true;
    if (!MARKUP.has(ext)) continue;
    for (const link of localLinks(text)) {
      if (link.startsWith("/")) {
        // /sdk/ es del hub y está siempre.
        if (!link.startsWith("/sdk/")) errors.push(`${path}: "${link}" starts with a slash. The game is served from a folder, so use a relative path.`);
        continue;
      }
      const target = resolve(path, link);
      if (target === null) errors.push(`${path}: "${link}" points outside the game's folder.`);
      else if (!paths.has(target)) errors.push(`${path}: "${link}" is not among the files${[...paths].some((p) => p.toLowerCase() === target.toLowerCase()) ? " with that exact case (upper and lower case matter)" : ""}.`);
    }
  }
  if (remote.size > 0) errors.push(`Loaded from other sites, which the hub blocks: ${list([...remote])}. Put a copy in the game's folder, if its license lets you.`);
  const named = [...otherHosts].filter((host) => ![...remote].some((r) => r.startsWith(`${host} `)));
  if (named.length > 0) warnings.push(`Other sites named in the code: ${list(named)}. A link is fine; loading something from there is not.`);

  const index = files.find((f) => f.path === "index.html")?.content;
  if (index !== undefined) {
    if (!/<meta\b[^>]*name\s*=\s*["']?viewport/i.test(index)) warnings.push("index.html has no viewport meta tag, so on a phone everything will look tiny.");
    if (!/<title>[^<]*\S[^<]*<\/title>/i.test(index)) warnings.push("index.html has no <title>.");
    if (/\blocalStorage\b|\bsessionStorage\b/.test(code) && !index.includes("/sdk/hosted-shim.js")) {
      warnings.push(`The game uses localStorage. Put ${SHIM_TAG} first in the <head>: without it, the browser refuses storage inside the hub. (An upload adds this line by itself.)`);
    }
    if (code && !hearsInput) warnings.push("No sign of pointer, touch or click input. Many people play on a phone: every action needs a way to do it with a finger.");
  }
  if (/(?<!\.)\bStellarHub\.\w+\s*\(/.test(code) && !/StellarHub\s*\?\.|StellarHub\s*&&|!\s*(?:window\.)?StellarHub\b|typeof\s+(?:window\.)?StellarHub|if\s*\(\s*(?:window\.)?StellarHub/.test(code)) {
    warnings.push("StellarHub is called without checking that it exists. Use window.StellarHub?.score(n): not every place that shows the game has it.");
  }
  return { errors, warnings, bytes };
}

/** El informe, en texto. */
export function reportText({ errors, warnings, bytes }: Report, files: number): string {
  const lines = [`Checked ${files} ${files === 1 ? "file" : "files"}, ${bytes < 100_000 ? `${bytes} bytes` : `${(bytes / MB).toFixed(1)} MB`}.`];
  if (errors.length > 0) lines.push("", `Errors, they break the game in the hub (${errors.length}):`, ...errors.map((e) => `- ${e}`));
  if (warnings.length > 0) lines.push("", `To look at (${warnings.length}):`, ...warnings.map((w) => `- ${w}`));
  if (errors.length === 0) lines.push("", warnings.length === 0 ? "Nothing to fix." : "No errors.");
  lines.push("", "This reads the files, it does not run them. Open the game in a browser and play it from start to end, on a computer and at phone size.");
  return lines.join("\n");
}
