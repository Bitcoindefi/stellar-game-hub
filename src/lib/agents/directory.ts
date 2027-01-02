import { GAMEDEV_RESOURCES, RESOURCE_CATEGORIES, groupedResources, type GamedevResource, type ResourceCategory } from "@/lib/gamedev/resources";
import { LOCAL_MCP, setupText } from "@/lib/gamedev/setup";
import { RESOURCE_USES } from "@/lib/gamedev/uses";
import { normalize } from "@/lib/games/labels";
import { getDictionary } from "@/lib/i18n";
import type { Locale } from "@/lib/i18n/config";

/** El directorio de recursos, en el texto que lee un agente. */

/** Lo que tiene que saber de cada nota de licencia, sin abrir la página. */
const MEANING: Record<Locale, Partial<Record<NonNullable<GamedevResource["badge"]>, string>>> = {
  en: {
    "cc-by": "credit the author",
    "in-game-only": "free inside a game; never share the files on their own, not even in a public repository",
    "paid-account": "needs the person's own account and spends credits: ask first",
    "check-license": "no standard license found: read it or ask the author first",
    "per-file-license": "each file has its own license",
    "free-use": "free to use, except reselling the files",
    "noncommercial": "noncommercial license: a paid or commercial game needs the author's permission",
  },
  es: {
    "cc-by": "nombrá al autor",
    "in-game-only": "gratis adentro de un juego; nunca compartas los archivos sueltos, tampoco en un repo público",
    "paid-account": "pide una cuenta propia de la persona y gasta créditos: preguntá antes",
    "check-license": "sin una licencia estándar: leela o preguntale al autor antes",
    "per-file-license": "cada archivo tiene su licencia",
    "free-use": "de uso libre, salvo revender los archivos",
    "noncommercial": "licencia no comercial: un juego pago o comercial necesita permiso del autor",
  },
};

function entry(r: GamedevResource, lang: Locale): string {
  const badge = r.badge && `${getDictionary(lang).resources.badges[r.badge]}${MEANING[lang][r.badge] ? ` (${MEANING[lang][r.badge]})` : ""}`;
  return [
    `### ${r.name} [${r.id}]`,
    RESOURCE_USES[r.id][lang],
    `- ${lang === "es" ? "Sitio" : "Site"}: ${r.url}`,
    ...(r.mcp ? [`- MCP: ${r.mcp}`] : []),
    ...(badge ? [`- ${lang === "es" ? "Licencia" : "License"}: ${badge}`] : []),
    ...(LOCAL_MCP[r.id] ? [setupText(LOCAL_MCP[r.id])] : []),
    ...(r.licenseUrl ? [`- ${lang === "es" ? "Texto de la licencia" : "License text"}: ${r.licenseUrl}`] : []),
  ].join("\n");
}

/** Los recursos que son un servidor MCP: alojados, o que corren en la máquina de la persona. */
export const MCP_RESOURCES: readonly GamedevResource[] = GAMEDEV_RESOURCES.filter((r) => r.mcp || LOCAL_MCP[r.id]);

/** Cómo sumar uno alojado. Los nombres de cada comando son los mismos que en clients.ts. */
function hostedSetup({ id, mcp }: GamedevResource): string {
  return [
    "- Setup (tell the person what you are adding and wait for their yes):",
    `  Claude Code: \`claude mcp add --transport http ${id} ${mcp}\``,
    `  Codex: \`codex mcp add ${id} --url ${mcp}\``,
    `  Gemini CLI: \`gemini mcp add --transport http ${id} ${mcp}\``,
    "  Claude on the web or the app: the person adds the address as a custom connector.",
    `  Other agents: \`${JSON.stringify({ mcpServers: { [id]: { type: "http", url: mcp } } })}\``,
  ].join("\n");
}

/** La lista corta de servidores, o uno solo con sus pasos. */
export function mcpServersText(id: string | undefined, lang: Locale): string {
  const one = MCP_RESOURCES.find((r) => r.id === id);
  if (one) return [entry(one, lang), ...(one.mcp ? [hostedSetup(one)] : []), "The new tools may only show up after the agent is restarted."].join("\n");
  return [
    "MCP servers that help with a game, besides this one. Ask for one by its id to get the setup.",
    MCP_RESOURCES.map((r) => `- ${r.name} [${r.id}], ${r.mcp ? "hosted, nothing to install" : "runs on the person's computer"}${r.badge === "paid-account" ? ", needs their own account and spends credits" : ""}. ${RESOURCE_USES[r.id][lang]}`).join("\n"),
    "Add only what the game needs, and only after the person says yes.",
  ].join("\n\n");
}

const heading = (category: ResourceCategory, lang: Locale) => `## ${getDictionary(lang).resources.categories[category].title} [${category}]`;

/** Los recursos que nombran todas las palabras buscadas, en cualquiera de los dos idiomas. */
export function findResources({ query = "", category }: { query?: string; category?: ResourceCategory }): GamedevResource[] {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  return GAMEDEV_RESOURCES.filter((r) => {
    if (category && r.category !== category) return false;
    if (words.length === 0) return true;
    const titles = (["es", "en"] as const).map((lang) => getDictionary(lang).resources.categories[r.category]).flatMap(({ title, body }) => [title, body]);
    const text = normalize([r.id, r.name, r.category, RESOURCE_USES[r.id].es, RESOURCE_USES[r.id].en, ...titles].join(" "));
    return words.every((word) => text.includes(word));
  });
}

export function resourcesText(found: readonly GamedevResource[], lang: Locale): string {
  return RESOURCE_CATEGORIES.flatMap((category) => {
    const items = found.filter((r) => r.category === category);
    return items.length === 0 ? [] : [heading(category, lang), ...items.map((r) => entry(r, lang))];
  }).join("\n\n");
}

/** El directorio entero, para /agents/resources.md y el recurso hub://directory. */
export function directoryText(): string {
  const count = groupedResources().reduce((n, g) => n + g.items.length, 0);
  return [
    "# Resources for making web games",
    `${count} tools, catalogs and guides, by stage. Stellar Game Hub hosts none of them: each link goes to its own site. Read the license of every file before you use it.`,
    resourcesText(GAMEDEV_RESOURCES, "en"),
    "",
  ].join("\n\n");
}
