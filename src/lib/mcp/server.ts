import { McpServer, createMcpHandler, fromJsonSchema } from "@modelcontextprotocol/server";
import { guideEntry } from "@/lib/gamedev/guide";
import { GAMEDEV_RESOURCES, RESOURCE_CATEGORIES, type GamedevResource, type ResourceCategory } from "@/lib/gamedev/resources";
import { LOCAL_MCP, RUNS_ON, claudeAddCommand, runsOn } from "@/lib/gamedev/setup";
import { SOUND_KINDS, newSound, parseSound, soundEditor, soundPath, type SoundKind } from "@/lib/gamedev/sfx";
import { getDictionary } from "@/lib/i18n";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { MCP_NAME } from "./connect";
import { GUIDE_TOPICS, hubGuide, type GuideTopic } from "./hub-guide";

/**
 * El servidor MCP del hub: un dev conecta su agente de IA una vez y el agente
 * encuentra los recursos, sabe cómo instalarlos y genera sonidos.
 *
 * Es público y de sólo lectura, sin cuentas ni estado: no sabe quién pregunta y
 * no guarda nada. Los recursos salen de src/lib/gamedev/resources.ts y de la
 * guía, así que uno nuevo aparece solo. Los textos van en inglés porque los lee
 * un agente; el "cómo usarlo" sale de la guía, en español.
 */

const INSTRUCTIONS = `${SITE_NAME} (${SITE_URL}) is a store of web games. This server gives you its curated, free resources for making a web game: art, UI, shaders, audio, Blender-to-web 3D tools and Godot add-ons.

Use it when the developer is making or improving a game.
1. \`list_resources\` shows them all, with where each one runs. Pick by what the game needs.
2. \`get_resource\` gives the install steps, the config and the pitfalls of one. Read it before using or recommending it.
3. \`generate_sound\` makes sound effects right here and returns WAV links to download into the project.
4. \`hub_guide\` has the limits a game must meet to get into the hub. Read "publish" before choosing an engine: size rules some out.

Nothing here installs anything for you. When a resource runs on the developer's machine, show them the command and get their OK before you run it. The how-to texts are in Spanish; answer in the developer's language.`;

const LABELS = getDictionary("en").resources.categories;
const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } as const;
const text = (value: string) => ({ content: [{ type: "text" as const, text: value }] });
const failure = (value: string) => ({ ...text(value), isError: true });

export function listText(category?: ResourceCategory): string {
  const groups = RESOURCE_CATEGORIES.filter((c) => !category || c === category).map((c) => {
    const lines = GAMEDEV_RESOURCES.filter((r) => r.category === c).map((r) => {
      const what = guideEntry(r)?.what;
      return `- \`${r.id}\` ${r.name} [${runsOn(r)}]${what ? `: ${what}` : ""}`;
    });
    return `## ${LABELS[c].title} (${c})\n${lines.join("\n")}`;
  });
  const legend = Object.entries(RUNS_ON).map(([key, meaning]) => `- [${key}] ${meaning}`);
  return `${groups.join("\n\n")}\n\n## Where each one runs\n${legend.join("\n")}`;
}

export function resourceText(r: GamedevResource): string {
  const { badges } = getDictionary("en").resources;
  const entry = guideEntry(r);
  const where = runsOn(r);
  const mcp = LOCAL_MCP[r.id];
  const parts = [
    `# ${r.name}`,
    `${r.url}\n${r.badge ? `License type: ${badges[r.badge]}. ` : ""}Check the exact license at the source before shipping anything from it.`,
    entry?.what,
    `## Where it runs\n${RUNS_ON[where]}`,
  ];
  if (mcp) {
    parts.push(
      `## Set it up\n${mcp.steps.map((s, i) => `${i + 1}. ${s}`).join("\n")}`,
      `Claude Code:\n\`\`\`sh\n${claudeAddCommand(mcp)}\n\`\`\``,
      `Cursor (.cursor/mcp.json) and other agents that use this format:\n\`\`\`json\n${JSON.stringify({ mcpServers: { [mcp.server]: mcp.config } }, null, 2)}\n\`\`\``,
      mcp.notes.map((n) => `- ${n}`).join("\n"),
    );
  }
  if (where === "godot-addon") {
    parts.push(
      `## Set it up\n1. Get the version that matches the project's Godot version. If the notes below name an edition, such as GDExtension, get that one. Releases: ${r.url}/releases\n2. Copy what is under its addons/ folder into the project's addons/ folder. If the repository is a full example project, copy the parts you need.\n3. If it has a plugin.cfg, enable it in Project > Project Settings > Plugins.\n4. Read hub_guide with topic "godot" before exporting: a Godot 4 build doesn't fit in the hub's upload.`,
    );
  }
  // El comando de un servidor MCP ya está arriba: el de la guía sería el mismo, repetido.
  const inHub = mcp ? entry?.inHub.replace(/\s*En\s+Claude Code:\n+```sh\n[\s\S]*?\n```/, "") : entry?.inHub;
  if (inHub) parts.push(`## Using it for a hub game\n${inHub[0].toUpperCase()}${inHub.slice(1)}`);
  return parts.filter(Boolean).join("\n\n");
}

export function createHubServer(origin: string): McpServer {
  const server = new McpServer(
    { name: MCP_NAME, title: SITE_NAME, version: "1.0.0", websiteUrl: `${SITE_URL}/recursos` },
    // La lista no cambia mientras el servidor corre: sin avisos de cambios no hay conexiones que queden abiertas.
    { instructions: INSTRUCTIONS, capabilities: { tools: { listChanged: false } } },
  );

  server.registerTool(
    "list_resources",
    {
      title: "List game-making resources",
      description:
        "List the hub's free, curated resources for making a web game (icons, palettes, fonts, UI references, shaders, level editors, sound, music, Blender-to-web 3D tools, Godot add-ons), with what each one is and where it runs. Start here.",
      inputSchema: fromJsonSchema<{ category?: ResourceCategory }>({
        type: "object",
        properties: { category: { type: "string", enum: [...RESOURCE_CATEGORIES], description: `Only this stage. Leave it out to see them all. ${RESOURCE_CATEGORIES.map((c) => `${c}: ${LABELS[c].title}`).join("; ")}.` } },
        additionalProperties: false,
      }),
      annotations: READ_ONLY,
    },
    async ({ category }) => text(`${listText(category)}\n\nCall \`get_resource\` with an id for how to install and use it.`),
  );

  server.registerTool(
    "get_resource",
    {
      title: "How to install and use a resource",
      description: "Everything needed to use one resource: what it is, where it runs, how to use it in a hub game and what to watch out for. MCP servers and Godot add-ons also come with setup steps and ready-to-paste config.",
      inputSchema: fromJsonSchema<{ id: string }>({
        type: "object",
        properties: { id: { type: "string", maxLength: 80, description: "The id from list_resources, such as godot-mcp or lospec." } },
        required: ["id"],
        additionalProperties: false,
      }),
      annotations: READ_ONLY,
    },
    async ({ id }) => {
      const resource = GAMEDEV_RESOURCES.find((r) => r.id === id.trim().toLowerCase());
      return resource ? text(resourceText(resource)) : failure(`There is no resource with that id. Valid ids: ${GAMEDEV_RESOURCES.map((r) => r.id).join(", ")}`);
    },
  );

  server.registerTool(
    "generate_sound",
    {
      title: "Generate retro sound effects",
      description: `Generate 8-bit style sound effects for a game (made with jsfxr, free to use, no credit needed). Returns WAV links to download into the project. Kinds: ${Object.entries(SOUND_KINDS)
        .map(([kind, { use }]) => `${kind} (${use})`)
        .join(", ")}. To get closer to one you liked, pass its code as variation_of.`,
      inputSchema: fromJsonSchema<{ kind?: SoundKind; variation_of?: string; count?: number }>({
        type: "object",
        properties: {
          kind: { type: "string", enum: Object.keys(SOUND_KINDS), description: "What the sound is for. Not needed with variation_of." },
          variation_of: { type: "string", maxLength: 200, description: "The code of an earlier sound, to get small variations of it." },
          count: { type: "integer", minimum: 1, maximum: 5, description: "How many to generate, to choose from. 3 by default." },
        },
        additionalProperties: false,
      }),
      // Cada llamada da sonidos nuevos.
      annotations: { ...READ_ONLY, idempotentHint: false },
    },
    async ({ kind, variation_of, count = 3 }) => {
      const base = variation_of ? parseSound(variation_of) : null;
      if (variation_of && !base) return failure("variation_of isn't a valid sound code. Use a code returned by this tool.");
      if (!base && !kind) return failure(`Pass a kind (${Object.keys(SOUND_KINDS).join(", ")}) or variation_of.`);
      const sounds = Array.from({ length: count }, () => newSound(base ? { variationOf: base } : { kind: kind! }));
      const lines = sounds.map(
        (s, i) => `${i + 1}. ${s.seconds} s\n   WAV: ${origin}${soundPath(s.code)}\n   Tweak by hand: ${soundEditor(s.code)}\n   Code: ${s.code}`,
      );
      return text(
        `${lines.join("\n")}\n\nDownload the one you want into the project, for example: curl -o ${kind ?? "sound"}.wav "${origin}${soundPath(sounds[0].code)}"\nShip the file with the game; don't link to the hub from it. You can't hear them, so let the developer choose.`,
      );
    },
  );

  server.registerTool(
    "hub_guide",
    {
      title: "Requirements to get a game into the hub",
      description:
        "Rules and limits of Stellar Game Hub for a game. publish: size limits, sandbox and how a game gets in. godot: whether a Godot build fits and how to export it for the web. checklist: which resource to use at each stage.",
      inputSchema: fromJsonSchema<{ topic: GuideTopic }>({
        type: "object",
        properties: { topic: { type: "string", enum: [...GUIDE_TOPICS] } },
        required: ["topic"],
        additionalProperties: false,
      }),
      annotations: READ_ONLY,
    },
    async ({ topic }) => text(hubGuide(topic)),
  );

  return server;
}

/**
 * Atiende la revisión 2026-07-28 de MCP y también los agentes con una anterior.
 * `maxSubscriptions: 0`: nadie puede dejar una función abierta esperando avisos
 * que este servidor nunca manda.
 */
const handler = createMcpHandler((ctx) => createHubServer(ctx.requestInfo ? new URL(ctx.requestInfo.url).origin : SITE_URL), {
  maxSubscriptions: 0,
  maxRequestBodySize: 64 * 1024,
});

export const handleMcp = (request: Request) => handler.fetch(request);
