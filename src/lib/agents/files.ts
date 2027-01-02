import { readFile } from "node:fs/promises";
import path from "node:path";
import { SITE_URL } from "@/lib/site";
import { STARTER_DIR } from "./prompt";

/**
 * Los archivos públicos que el servidor MCP entrega como texto. Son los mismos
 * que se bajan de la web: acá sólo se leen del disco.
 *
 * La lista es fija, y next.config.ts la incluye en la función (`/mcp` en
 * `outputFileTracingIncludes`). Un test comprueba que existan todos.
 */
export const DOCS = { guide: "agents/guide.md", craft: "agents/craft.md", sdk: "agents/sdk.md", stellar: "agents/stellar.md", characters: "agents/characters.md", motion: "agents/motion.md" } as const;
export type DocName = keyof typeof DOCS;

export const STARTER_FILES = ["index.html", "style.css", "rules.js", "game.js", "icon.svg"] as const;

const publicFile = (name: string) => readFile(path.join(/* turbopackIgnore: true */ process.cwd(), "public", name), "utf8");

export const readDoc = (name: DocName) => publicFile(DOCS[name]);

export async function readStarter(): Promise<{ path: string; url: string; text: string }[]> {
  return Promise.all(STARTER_FILES.map(async (file) => ({ path: file, url: `${SITE_URL}/${STARTER_DIR}/${file}`, text: await publicFile(`${STARTER_DIR}/${file}`) })));
}
