import { RESOURCE_CATEGORIES, type ResourceCategory } from "@/lib/gamedev/resources";
import { LIBRARY_JOBS, READY_LIBRARIES, librariesFor, libraryLine, libraryText, type LibraryJob } from "@/lib/gamedev/ready-libraries";
import { SOUND_KINDS, newSound, parseSound, soundEditor, soundPath, type SoundKind } from "@/lib/gamedev/sfx";
import { searchGames } from "@/lib/games/catalog";
import { genreLabel, localize } from "@/lib/games/i18n";
import { isWeb3 } from "@/lib/games/labels";
import type { GameManifest } from "@/lib/games/types";
import { LOCALES, isLocale, localePath, type Locale } from "@/lib/i18n/config";
import { jamsText } from "@/lib/jams/agent";
import { JAM_KINDS } from "@/lib/jams/events";
import { MAX_PAGE, MODEL_KINDS, POLYFORK_LICENSE, parseSearch, type ModelResults, type ModelSearch } from "@/lib/models/polyfork";
import type { ModelsFailure } from "@/lib/models/search";
import { SITE_URL } from "@/lib/site";
import type { Row } from "@/lib/stellar/arcade";
import { VERDICTS, isTransactionHash, type CheckedTransaction } from "@/lib/stellar/verify-tx";
import { LIMITS, MB } from "@/lib/studio/limits";
import { checkGame, reportText, type GivenFile } from "./check";
import { MCP_RESOURCES, directoryText, findResources, mcpServersText, resourcesText } from "./directory";
import type { DocName } from "./files";
import { ToolError, type McpServer, type Tool } from "./protocol";
import { MAX_IDEA, MCP_NAME, buildFromLibrariesPrompt, buildPrompt, verifiedPrompt } from "./prompt";

/**
 * Lo que ofrece el servidor MCP del hub: lo que necesita un agente para hacer un
 * juego con una persona. Todo es de sólo lectura y público: no hay cuenta, ni
 * clave, ni nada que se guarde de quien pregunta.
 *
 * Lo que sale a buscar datos entra por `AgentData` (ver server.ts), así las
 * pruebas no necesitan red.
 */
export type AgentData = {
  doc(name: DocName): Promise<string>;
  starter(): Promise<{ path: string; url: string; text: string }[]>;
  models(search: ModelSearch): Promise<ModelResults | ModelsFailure>;
  /** El catálogo, sin los juegos dados de baja. */
  games(): Promise<GameManifest[]>;
  /** Los juegos con puntajes que comprueba un contrato. */
  verifiedGames: readonly string[];
  /** La tabla de un juego en un día; sin día, la de hoy. */
  leaderboard(gameId: string, day: number | null): Promise<{ day: number; rows: Row[] }>;
  /** Una frase con el motivo si ese hash no manda una partida. */
  verify(hash: string): Promise<CheckedTransaction | string>;
};

type Args = Record<string, unknown>;

function text(args: Args, name: string, { max, required = false }: { max: number; required?: boolean }): string {
  const value = args[name];
  if (value === undefined || value === null || value === "") {
    if (required) throw new ToolError(`Missing "${name}".`);
    return "";
  }
  if (typeof value !== "string") throw new ToolError(`"${name}" must be text.`);
  if (value.length > max) throw new ToolError(`"${name}" is too long: ${max} characters at most.`);
  return value.trim();
}

function oneOf<T extends string>(args: Args, name: string, options: readonly T[]): T | undefined {
  const value = text(args, name, { max: 60 });
  if (!value) return undefined;
  if (!(options as readonly string[]).includes(value)) throw new ToolError(`"${name}" must be one of: ${options.join(", ")}.`);
  return value as T;
}

const langOf = (args: Args): Locale => {
  const value = args.lang;
  return isLocale(value) ? value : "en";
};

const LANG = { type: "string", enum: [...LOCALES], description: "Language of the answer. Defaults to en." };
const object = (properties: Record<string, unknown>, required: string[] = []) => ({ type: "object", properties, ...(required.length > 0 ? { required } : {}), additionalProperties: false });
const NOTHING = object({});
/** Cuántos juegos se listan de una vez. */
const MOST_GAMES = 60;

const FENCE: Record<string, string> = { html: "html", css: "css", js: "js", svg: "xml" };

/** Hasta cuánto texto se revisa por pedido. La ruta corta antes si el cuerpo es más grande. */
export const MAX_CHECK_BYTES = 2 * MB;

function readFiles(args: Args): GivenFile[] {
  if (!Array.isArray(args.files) || args.files.length === 0) throw new ToolError('Send "files": a list of { path, content } or { path, size }.');
  if (args.files.length > LIMITS.files * 2) throw new ToolError(`Too many files: the hub takes ${LIMITS.files} at most.`);
  return args.files.map((file: unknown, i) => {
    const { path, content, size } = (file ?? {}) as Record<string, unknown>;
    if (typeof path !== "string" || path === "") throw new ToolError(`File ${i + 1} has no "path".`);
    if (content !== undefined && typeof content !== "string") throw new ToolError(`${path}: "content" must be the text of the file.`);
    if (size !== undefined && (typeof size !== "number" || !Number.isFinite(size) || size < 0)) throw new ToolError(`${path}: "size" must be a number of bytes.`);
    return { path: path.replace(/^\.\//, ""), content, size };
  });
}

function modelsText({ models, total, page, hasMore, query }: ModelResults): string {
  if (models.length === 0) return `No free models for "${query}". Try one simple noun in English, such as "tree" or "house".`;
  const rows = models.map((m) => {
    const facts = [m.kind, m.triangles && `${m.triangles} triangles`, m.size && `${m.size.x} x ${m.size.y} x ${m.size.z} m`, m.rigged && "with a skeleton"].filter(Boolean).join(", ");
    return `- ${m.title} (${facts})\n  GLB: ${m.glb}\n  Page: ${m.page}`;
  });
  return [
    `${total} free models on Polyfork for "${query || "everything"}", page ${page}.${hasMore ? ` Ask for page ${page + 1} to see more.` : ""}`,
    rows.join("\n"),
    `Download the GLB and keep it in the game's folder: a game can't load it from another site. Check the license and its credit line on each model's page and at ${POLYFORK_LICENSE}.`,
  ].join("\n\n");
}

function gamesText(found: GameManifest[], total: number, lang: Locale): string {
  if (found.length === 0) return `No games match. The hub has ${total}.`;
  const rows = found.slice(0, MOST_GAMES).map((game) => {
    const { title, tagline, genres, author, license } = localize(game, lang);
    return `- ${title} [${game.id}], by ${author.name}. ${tagline} ${genres.map((genre) => genreLabel(genre, lang)).join(", ")}.${isWeb3(game) ? " Uses a blockchain." : ""}${license ? ` License: ${license}.` : ""}\n  ${SITE_URL}${localePath(lang, `/games/${game.id}`)}`;
  });
  const more = found.length > MOST_GAMES ? ` These are the first ${MOST_GAMES}: search to see the others.` : "";
  return [`${found.length} of the ${total} games in the hub.${more}`, rows.join("\n")].join("\n\n");
}

const SOUND_NAMES = Object.keys(SOUND_KINDS) as SoundKind[];
/** Cuántos sonidos se piden de una vez. */
const MOST_SOUNDS = 5;

const dateOf = (day: number) => new Date(day * 86_400_000).toISOString().slice(0, 10);

export function hubTools(data: AgentData): Tool[] {
  const verified = data.verifiedGames;
  return [
    {
      name: "get_game_guide",
      title: "Guide: make a game for the hub",
      description: "Read this first. How to make a web game for Stellar Game Hub: the order of work, what a game can and can't do inside the hub, size limits, what a good game does, licenses and how it gets published.",
      inputSchema: NOTHING,
      run: () => data.doc("guide"),
    },
    {
      name: "get_craft_guide",
      title: "Build a game with AI: direction and a toolbox",
      description:
        "The craft of making a web game with a model: how to direct it instead of saying 'better', how to playtest it, and which tool fits each kind of game: browser games, 3D on the web, pixel and 2D, UI and HUD, motion and sound. A curated reading list by game type. Complements get_game_guide and search_resources.",
      inputSchema: NOTHING,
      run: () => data.doc("craft"),
    },
    {
      name: "search_resources",
      title: "Search the resource directory",
      description:
        "Tools, catalogs and guides for making games, almost all free: interface references, 3D characters, icons, palettes, fonts, sounds, music, shaders, level editors, Blender tools. Each one says what it is for, its license and, when it has one, the address of its own MCP server. Without a query it returns the whole directory.",
      inputSchema: object({
        query: { type: "string", maxLength: 80, description: 'Words to look for, in English or Spanish: "sound", "skeleton", "icons".' },
        category: { type: "string", enum: [...RESOURCE_CATEGORIES], description: "agent: the ones you can connect to over MCP." },
        lang: LANG,
      }),
      async run(args) {
        const query = text(args, "query", { max: 80 });
        const category = oneOf<ResourceCategory>(args, "category", RESOURCE_CATEGORIES);
        const found = findResources({ query, category });
        if (found.length === 0) return `Nothing for "${query}"${category ? ` in ${category}` : ""}. Try one word, or a category: ${RESOURCE_CATEGORIES.join(", ")}.`;
        return resourcesText(found, langOf(args));
      },
    },
    {
      name: "list_jams",
      title: "List game jams and hackathons",
      description:
        "Game jams and hackathons where the person can enter a game: open now and coming up, with submission dates in UTC, prizes, the official page, if they take browser games and what their rules say about AI. Several ban anything made with AI, so check this before you help someone enter.",
      inputSchema: object({
        kind: { type: "string", enum: [...JAM_KINDS], description: "Only jams or only hackathons." },
        ai: { type: "string", enum: ["allowed"], description: "allowed: only the ones whose rules accept games made with AI." },
        lang: LANG,
      }),
      async run(args) {
        return jamsText(Date.now(), { kind: oneOf(args, "kind", JAM_KINDS), ai: oneOf(args, "ai", ["allowed"] as const) !== undefined, lang: langOf(args) });
      },
    },
    {
      name: "get_web_libraries",
      title: "Get libraries ready for the game's folder",
      description:
        "Libraries for a web game with the exact files to copy, because inside the hub a game can't load anything from a CDN: 3D and 2D engines, physics, camera, effects, sound, HUD motion and a touch joystick. Each one comes with a fixed version, its weight, its license, the import map if it needs one and a short module that was run under the hub's own rules. Without arguments it lists them. Use it before you write an engine, a physics system or a joystick by hand.",
      inputSchema: object({
        job: { type: "string", enum: [...LIBRARY_JOBS], description: "What it is for. Returns the ones that do it, to compare." },
        library: { type: "string", enum: READY_LIBRARIES.map((l) => l.id), description: "One of them, with its files and its example." },
      }),
      async run(args) {
        const id = oneOf(args, "library", READY_LIBRARIES.map((l) => l.id));
        const job = oneOf<LibraryJob>(args, "job", LIBRARY_JOBS);
        if (id) return libraryText(READY_LIBRARIES.find((l) => l.id === id)!);
        return [
          job ? `Libraries for ${job}:` : "Libraries ready to copy into a game:",
          librariesFor(job).map(libraryLine).join("\n"),
          `Call this again with "library" to get the files and an example. A game can weigh ${LIMITS.buildBytes / MB} MB in total, and a small one often needs none: canvas and plain JavaScript are enough.`,
        ].join("\n\n");
      },
    },
    {
      name: "get_mcp_servers",
      title: "Get other MCP servers for making games",
      description:
        "Other MCP servers this agent can add to work on a game, and how to set up each one: interface references and 3D characters from OpenGame, models from Polyfork, 3D props made by code with Bob, Blender, Godot, and paid ones for 3D and sound. Without an id it returns the list; with one, the commands for each agent. Ask the person before adding any.",
      inputSchema: object({
        id: { type: "string", enum: MCP_RESOURCES.map((r) => r.id), description: "The server to set up." },
        lang: LANG,
      }),
      run: async (args) => mcpServersText(oneOf(args, "id", MCP_RESOURCES.map((r) => r.id)), langOf(args)),
    },
    {
      name: "search_3d_models",
      title: "Search free 3D models",
      description: "Free low poly 3D models from Polyfork as GLB files, with triangles, size and links. Search with one simple noun. For a character that moves, use get_3d_characters.",
      inputSchema: object(
        {
          query: { type: "string", maxLength: 60, description: 'What to look for: "tree", "castle".' },
          kind: { type: "string", enum: [...MODEL_KINDS] },
          page: { type: "integer", minimum: 1, maximum: MAX_PAGE },
        },
        ["query"],
      ),
      openWorld: true,
      async run(args) {
        const query = text(args, "query", { max: 60, required: true });
        const params = new URLSearchParams({ q: query, lang: "en" });
        const kind = oneOf(args, "kind", MODEL_KINDS);
        if (kind) params.set("kind", kind);
        if (args.page !== undefined) params.set("page", String(args.page));
        const found = await data.models(parseSearch(params));
        if (!("error" in found)) return modelsText(found);
        throw new ToolError(found.error === "busy" ? `Polyfork asks to wait. Try again in ${found.retryAfter} seconds.` : "Polyfork did not answer. Try again in a minute.");
      },
    },
    {
      name: "get_3d_characters",
      title: "Get 3D characters with animations",
      description:
        "Read this when a game needs a 3D person, creature or robot that moves. How to connect the OpenGame Game Character Database (more than 2,300 characters with a skeleton, 168 animations, free inside a game, no key), which files to take so the game fits in the hub, how to play them with Three.js, and what the license doesn't allow.",
      inputSchema: NOTHING,
      run: () => data.doc("characters"),
    },
    {
      name: "get_character_motion",
      title: "Generate custom character animation",
      description:
        "Read this when a game needs a specific human animation that no ready set has: a custom turn, a vault, parkour or a timed gesture. How to use Ajian Motion, an open-source (MIT) engine that generates procedural human motion and exports it as BVH or JSON to retarget onto a humanoid rig, including OpenGame characters. Says how to set it up, generate and export, and what its noncommercial character license doesn't allow. Complements get_3d_characters.",
      inputSchema: NOTHING,
      run: () => data.doc("motion"),
    },
    {
      name: "generate_sound",
      title: "Generate retro sound effects",
      description: `Makes 8-bit style sound effects for a game, with jsfxr. Free to use, no credit needed. Returns WAV links to download into the game's folder. Kinds: ${SOUND_NAMES.map((kind) => `${kind} (${SOUND_KINDS[kind].use})`).join(", ")}. To get closer to one the person liked, pass its code as variation_of.`,
      inputSchema: object({
        kind: { type: "string", enum: SOUND_NAMES, description: "What the sound is for. Not needed with variation_of." },
        variation_of: { type: "string", maxLength: 200, description: "The code of an earlier sound, to get others like it." },
        count: { type: "integer", minimum: 1, maximum: MOST_SOUNDS, description: "How many, to choose from. Defaults to 3." },
      }),
      async run(args) {
        const kind = oneOf<SoundKind>(args, "kind", SOUND_NAMES);
        const code = text(args, "variation_of", { max: 200 });
        const original = code ? parseSound(code) : null;
        if (code && !original) throw new ToolError('"variation_of" is not the code of a sound. Use one that this tool gave you.');
        if (!original && !kind) throw new ToolError(`Send "kind" (${SOUND_NAMES.join(", ")}) or "variation_of".`);
        const count = args.count ?? 3;
        if (!Number.isInteger(count) || (count as number) < 1 || (count as number) > MOST_SOUNDS) throw new ToolError(`"count" must be a whole number from 1 to ${MOST_SOUNDS}.`);
        const sounds = Array.from({ length: count as number }, () => newSound(original ? { variationOf: original } : { kind: kind! }));
        return [
          ...sounds.map((s, i) => `${i + 1}. ${s.seconds} seconds\n   WAV: ${SITE_URL}${soundPath(s.code)}\n   Change it by hand: ${soundEditor(s.code)}\n   Code: ${s.code}`),
          "Download the files into the game's folder: a game can't load them from another site. You can't hear them, so let the person choose.",
        ].join("\n\n");
      },
    },
    {
      name: "get_starter_game",
      title: "Get the example game",
      description: "The complete source of Apagón, a small finished game of the hub: five files, no build step. Use its structure (rules apart, texts in two languages, sound, input, saving, calls to the hub) and give your game its own rules, name and art.",
      inputSchema: NOTHING,
      async run() {
        const files = await data.starter();
        return [
          "Apagón, by Stellar Game Hub. MIT license. The code is yours to use; the name and the drawings are of this game, so make your own.",
          ...files.map((f) => `## ${f.path}\n${f.url}\n\n\`\`\`${FENCE[f.path.split(".").pop() ?? ""] ?? ""}\n${f.text.trimEnd()}\n\`\`\``),
        ].join("\n\n");
      },
    },
    {
      name: "get_sdk",
      title: "Get the hub's SDK reference",
      description: "How a game of the hub's catalog reads the player's name and sends scores, achievements and verified runs.",
      inputSchema: NOTHING,
      run: () => data.doc("sdk"),
    },
    {
      name: "get_stellar_guide",
      title: "Guide: scores checked by a Stellar contract",
      description: "How to make the scores of a game verifiable: the contract plays the run again and works out the score. Says which games fit, the interface to implement and what to be careful with.",
      inputSchema: NOTHING,
      run: () => data.doc("stellar"),
    },
    {
      name: "check_game",
      title: "Check a game's files",
      description:
        "Checks the files of a game before publishing: size, paths and types that the hub accepts, links to missing files, things loaded from other sites, and what the hub's sandbox blocks. Send the text of the HTML, CSS and JavaScript files; for images, sound and models, the path and the size are enough. It reads the files, it doesn't run or keep them. You can also use it with files of any static web game.",
      inputSchema: object(
        {
          files: {
            type: "array",
            minItems: 1,
            items: object(
              {
                path: { type: "string", description: 'From the root of the game: "index.html", "art/ship.png".' },
                content: { type: "string", description: "The text of the file." },
                size: { type: "integer", minimum: 0, description: "Bytes, for a file whose text you don't send." },
              },
              ["path"],
            ),
          },
        },
        ["files"],
      ),
      async run(args) {
        const files = readFiles(args);
        return reportText(checkGame(files), files.length);
      },
    },
    {
      name: "list_games",
      title: "List the hub's games",
      description: "The games in the hub, with their author, license and page. Useful to see what already exists before you choose an idea.",
      inputSchema: object({ query: { type: "string", maxLength: 80, description: "A title, a genre or an author." }, lang: LANG }),
      async run(args) {
        const query = text(args, "query", { max: 80 });
        const all = await data.games();
        const lang = langOf(args);
        return gamesText(query ? searchGames(query, all, lang) : all, all.length, lang);
      },
    },
    ...(verified.length > 0
      ? [
          {
            name: "get_leaderboard",
            title: "Read a verified scores table",
            description: "The best runs of a day in a game whose scores are checked by a Stellar contract, read from the contract on testnet.",
            inputSchema: object({
              game: { type: "string", enum: [...verified], description: `Defaults to ${verified[0]}.` },
              day: { type: "integer", minimum: 0, description: "Days since 1970-01-01, UTC. Defaults to today." },
            }),
            openWorld: true,
            async run(args: Args) {
              const game = oneOf(args, "game", verified) ?? verified[0];
              const asked = args.day;
              if (asked !== undefined && !(Number.isInteger(asked) && (asked as number) >= 0 && (asked as number) < 2 ** 32)) throw new ToolError('"day" must be a whole number of days since 1970-01-01.');
              const { day, rows } = await data.leaderboard(game, asked === undefined ? null : (asked as number));
              const title = `${game}, day ${day} (${dateOf(day)}, UTC)`;
              if (rows.length === 0) return `${title}: no verified runs in the contract. It keeps each day for 30 days.`;
              return [title, ...rows.map((r, i) => `${i + 1}. ${r.score} points in ${r.count} moves, ${r.player}`)].join("\n");
            },
          },
          {
            name: "verify_run",
            title: "Verify a run",
            description: "Checks the transaction of a verified run without trusting the hub's page: takes the moves from Stellar's testnet, plays them again and compares the score with the one in the contract.",
            inputSchema: object({ hash: { type: "string", pattern: "^[0-9a-fA-F]{64}$", description: "The hash of the transaction." } }, ["hash"]),
            openWorld: true,
            async run(args: Args) {
              const hash = text(args, "hash", { max: 100, required: true }).toLowerCase();
              if (!isTransactionHash(hash)) throw new ToolError("A transaction hash has 64 hexadecimal characters.");
              const found = await data.verify(hash);
              if (typeof found === "string") throw new ToolError(`Nothing to verify: ${found}.`);
              const { game, createdAt, sent, score, stored, verdict } = summary(found);
              return [verdict, "", `Game: ${game}`, `Sent: ${createdAt}`, `Player: ${sent.player}`, `Day: ${sent.day} (${dateOf(sent.day)})`, `Moves: ${sent.count}`, `Score, played again now: ${score}`, `Score in the contract: ${stored}`].join("\n");
            },
          },
        ]
      : []),
  ];
}

function summary({ game, createdAt, sent, check }: CheckedTransaction) {
  return { game, createdAt, sent, score: check.local?.score ?? "none", stored: check.stored ?? "none", verdict: VERDICTS[check.outcome] };
}

const INSTRUCTIONS = `Stellar Game Hub is a store of web games. This server helps you make a web game with a person: a guide, a directory of free resources, a complete example and a checker.

Call get_game_guide first, and get_craft_guide for how to direct the model and a toolbox by game type. Then search_resources and search_3d_models for assets, get_3d_characters if the game has 3D characters and get_character_motion to generate a custom animation for them, get_web_libraries for an engine, physics or a joystick with the exact files to copy, get_starter_game for the structure, and check_game before you say it is done. get_mcp_servers lists other servers you can add, such as Bob, Blender or Godot. list_jams has the game jams and hackathons where the person can enter the game.

The server also offers prompts to start from: create_game goes from an idea to a folder, and build_from_libraries plans a game by reusing these libraries instead of rewriting them.

Everything here is public and read-only: no account, no key. generate_sound makes simple sound effects right here. Publishing a game is done by the person, on the hub's site. Don't spend money, create accounts or publish anything without asking them.`;

export function hubServer(data: AgentData, version: string): McpServer {
  const doc = (name: DocName, title: string, description: string) => ({ uri: `hub://${name}`, name, title, description, mimeType: "text/markdown", read: () => data.doc(name) });
  return {
    info: { name: MCP_NAME, title: "Stellar Game Hub", version, websiteUrl: SITE_URL },
    instructions: INSTRUCTIONS,
    tools: hubTools(data),
    prompts: [
      {
        name: "create_game",
        title: "Create a game",
        description: "Make a web game for Stellar Game Hub, from an idea to a folder ready to publish.",
        arguments: [
          { name: "idea", description: `What the game is about. Without it, the agent suggests three. ${MAX_IDEA} characters at most.` },
          { name: "lang", description: "es or en." },
        ],
        build: ({ idea = "", lang }) => buildPrompt({ idea, lang: isLocale(lang) ? lang : "en" }),
      },
      {
        name: "add_verified_scores",
        title: "Add verified scores",
        description: "Have a Stellar contract check the scores of a game you already have.",
        arguments: [
          { name: "rules", description: "The rules of the game, in a few lines. Without them, the agent reads them from the code." },
          { name: "lang", description: "es or en." },
        ],
        build: ({ rules = "", lang }) => verifiedPrompt({ rules, lang: isLocale(lang) ? lang : "en" }),
      },
      {
        name: "build_from_libraries",
        title: "Build a game by reusing open-source libraries",
        description: "Turn an idea into a plan that reuses mature open-source libraries instead of rewriting them, with a 3D open-world racing game as the worked example. It hands each job to a ready library and points you at get_web_libraries and search_resources to fetch the files, inside the hub's limits.",
        arguments: [
          { name: "idea", description: `The game to build. Without it, a 3D open-world racing game. ${MAX_IDEA} characters at most.` },
          { name: "lang", description: "es or en." },
        ],
        build: ({ idea = "", lang }) => buildFromLibrariesPrompt({ idea, lang: isLocale(lang) ? lang : "en" }),
      },
    ],
    resources: [
      doc("guide", "Make a game for the hub", "Order of work, limits, what works inside the hub and how a game gets published."),
      doc("craft", "Build a game with AI", "Directing the model, playtests and a toolbox by game type."),
      doc("sdk", "The hub's SDK", "Player's name, scores, achievements and verified runs."),
      doc("stellar", "Scores checked by a Stellar contract", "Which games fit and what to implement."),
      doc("characters", "3D characters for your game", "How to connect OpenGame's character database, which files fit in the hub and what the license allows."),
      doc("motion", "Custom character motion", "How to generate custom human animation with Ajian Motion, export it as BVH or JSON, and what its noncommercial character license allows."),
      { uri: "hub://directory", name: "directory", title: "Resource directory", description: "Every tool, catalog and guide, with its license.", mimeType: "text/markdown", read: async () => directoryText() },
    ],
  };
}
