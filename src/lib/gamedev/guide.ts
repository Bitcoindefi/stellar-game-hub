import { readFileSync } from "node:fs";
import path from "node:path";
import { REPO_URL } from "@/lib/site";
import type { GamedevResource } from "./resources";

/**
 * La guía de recursos, leída como datos para los agentes de IA.
 *
 * El "cómo usarlo" de cada recurso está escrito una sola vez, en
 * docs/recursos-para-crear-juegos.md. Acá se lee de ahí y se une con
 * `resources.ts` por la URL, así un recurso nuevo aparece para los agentes
 * apenas entra en los dos lugares, sin tocar nada más. Un test exige que cada
 * recurso tenga su texto.
 *
 * El archivo viaja con el servidor por `outputFileTracingIncludes`
 * (next.config.ts).
 */

const GUIDE_FILE = "recursos-para-crear-juegos.md";
export const GUIDE_URL = `${REPO_URL}/blob/main/docs/${GUIDE_FILE}`;

export type GuideEntry = {
  /** Qué es. */
  what: string;
  /** Cómo usarlo en un juego del hub, con sus comandos y sus cuidados. */
  inHub: string;
};

const ENTRY = /^\s*\d+\.\s+\*\*.+?\*\*\s+—\s+<(https:\/\/[^>\s]+)>\s*$/;
const IN_HUB = "*En el hub:*";

/** Los links de la guía son relativos al repo: afuera tienen que ser direcciones completas. */
function absoluteLinks(markdown: string): string {
  return markdown
    .replace(/\]\(\.\.\//g, `](${REPO_URL}/blob/main/`)
    .replace(/\]\(#/g, `](${GUIDE_URL}#`);
}

/** Saca la sangría de la lista y une los renglones de cada párrafo. Los bloques de código quedan como están. */
function cleanBody(lines: string[]): string {
  const indent = Math.min(...lines.filter((l) => l.trim()).map((l) => l.length - l.trimStart().length));
  const out: string[] = [];
  let code = false;
  for (const line of lines.map((l) => l.slice(indent).trimEnd())) {
    const fence = line.startsWith("```");
    const joins = !code && !fence && line !== "" && !line.startsWith("*En el hub") && out.length > 0 && out[out.length - 1] !== "" && !out[out.length - 1].startsWith("```");
    if (joins) out[out.length - 1] += ` ${line}`;
    else out.push(line);
    if (fence) code = !code;
  }
  return out.join("\n").trim();
}

/** Cada recurso de la guía, por su URL. */
export function parseEntries(markdown: string): Map<string, GuideEntry> {
  const entries = new Map<string, GuideEntry>();
  const lines = markdown.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const url = ENTRY.exec(lines[i])?.[1];
    if (!url) continue;
    const body: string[] = [];
    // El texto de un recurso va con sangría: termina en el primer renglón que no la tiene.
    while (i + 1 < lines.length && (lines[i + 1] === "" || /^\s/.test(lines[i + 1])) && !ENTRY.test(lines[i + 1])) body.push(lines[++i]);
    if (!body.some((l) => l.trim())) continue;
    const text = absoluteLinks(cleanBody(body));
    const at = text.indexOf(IN_HUB);
    entries.set(url, {
      what: (at < 0 ? text : text.slice(0, at)).trim(),
      inHub: at < 0 ? "" : text.slice(at + IN_HUB.length).trim(),
    });
  }
  return entries;
}

/** Una sección entera, desde su título hasta el próximo del mismo nivel o más alto. */
export function parseSection(markdown: string, title: string): string | null {
  const lines = markdown.split("\n");
  const start = lines.findIndex((l) => /^#{2,4} /.test(l) && l.replace(/^#+ /, "").startsWith(title));
  if (start < 0) return null;
  const level = lines[start].indexOf(" ");
  let end = start + 1;
  while (end < lines.length && !(/^#{1,4} /.test(lines[end]) && lines[end].indexOf(" ") <= level)) end++;
  return absoluteLinks(lines.slice(start, end).join("\n").replace(/\n---\s*$/, "")).trim();
}

let markdown: string | null = null;
let entries: Map<string, GuideEntry> | null = null;

function guide(): string {
  return (markdown ??= readFileSync(path.join(process.cwd(), "docs", "recursos-para-crear-juegos.md"), "utf8"));
}

/** Lo que dice la guía de un recurso, o null si todavía no lo explica. */
export function guideEntry(resource: Pick<GamedevResource, "url">): GuideEntry | null {
  entries ??= parseEntries(guide());
  return entries.get(resource.url) ?? null;
}

export function guideSection(title: string): string | null {
  return parseSection(guide(), title);
}
