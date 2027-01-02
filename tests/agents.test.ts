import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { pathToRegexp } from "next/dist/compiled/path-to-regexp";
import { GET as resourcesMd } from "@/app/agents/resources.md/route";
import { checkGame, reportText, type GivenFile } from "@/lib/agents/check";
import { CLIENTS } from "@/lib/agents/clients";
import { MCP_RESOURCES, directoryText, findResources } from "@/lib/agents/directory";
import { DOCS, STARTER_FILES, readDoc, readStarter } from "@/lib/agents/files";
import { CORS, originAllowed, readBody } from "@/lib/agents/http";
import { LINWZOT_POST, MAX_IDEA, MCP_URL, STARTER_DIR, buildFromLibrariesPrompt, buildPrompt, verifiedPrompt } from "@/lib/agents/prompt";
import { hubServer, type AgentData } from "@/lib/agents/tools";
import { LIBRARY_JOBS, READY_LIBRARIES, withNeeds } from "@/lib/gamedev/ready-libraries";
import { GAMEDEV_RESOURCES } from "@/lib/gamedev/resources";
import { games } from "@/lib/games/catalog";
import { getDictionary } from "@/lib/i18n";
import { LOCALES } from "@/lib/i18n/config";
import { SITE_URL } from "@/lib/site";
import { LIMITS, MB } from "@/lib/studio/limits";
import { TEXT_LIMITS } from "@/lib/studio/listing";
import { config as proxyConfig } from "@/proxy";

const RUN = "a".repeat(64);
const data: AgentData = {
  doc: readDoc,
  starter: readStarter,
  models: async ({ query, page }) =>
    query === "busy"
      ? { error: "busy", retryAfter: "30" }
      : { query, total: 1, page, hasMore: false, models: [{ id: "x", title: "Pine Tree", kind: "prop", triangles: 120, page: "https://polyfork.dev/asset/x", thumbnail: null, glb: "https://cdn.polyfork.dev/x.glb", size: { x: 1, y: 2, z: 1 }, rigged: false }] },
  games: async () => games,
  verifiedGames: ["2048"],
  leaderboard: async (_, day) => ({ day: day ?? 20_450, rows: day === 1 ? [] : [{ player: "GAAA", score: 760, count: 102 }] }),
  verify: async (hash) =>
    hash === RUN
      ? {
          hash,
          game: "2048",
          createdAt: "2026-12-27T20:00:00.000Z",
          sent: { player: "GAAA", rules: "C", day: 20_450, moves: "", count: 102 },
          check: { outcome: "match", local: { score: 760, maxTile: 64 } as never, stored: 760 },
        }
      : "testnet does not know that transaction",
};
const server = hubServer(data, "1.0.0");
const run = (name: string, args: Record<string, unknown> = {}) => server.tools.find((t) => t.name === name)!.run(args);

const publicText = (path: string) => readFileSync(`public/${path}`, "utf8");
const AGENT_TEXTS = [...Object.values(DOCS), "llms.txt"];

describe("herramientas del servidor MCP", () => {
  it("cada una tiene un esquema cerrado y una descripción", () => {
    expect(new Set(server.tools.map((t) => t.name)).size).toBe(server.tools.length);
    for (const tool of server.tools) {
      expect(tool.name).toMatch(/^[a-z][a-z0-9_]{2,40}$/);
      expect(tool.inputSchema, tool.name).toMatchObject({ type: "object", additionalProperties: false });
      expect(tool.description.length, tool.name).toBeGreaterThan(40);
    }
  });

  it("sin contratos no ofrece las del puntaje verificado", () => {
    const names = hubServer({ ...data, verifiedGames: [] }, "1").tools.map((t) => t.name);
    expect(names).not.toContain("get_leaderboard");
    expect(names).not.toContain("verify_run");
  });

  it("da la guía, el oficio, el SDK y la de Stellar", async () => {
    expect(await run("get_game_guide")).toContain("Work in this order");
    expect(await run("get_craft_guide")).toContain("everyonebpup");
    expect(await run("get_sdk")).toContain("StellarHub");
    expect(await run("get_stellar_guide")).toContain("open_day");
  });

  it("busca recursos por palabra, en los dos idiomas, y por categoría", async () => {
    expect(await run("search_resources", { query: "opengame" })).toContain("https://characters.opengame.io/mcp");
    expect(findResources({ query: "sonido" }).length).toBeGreaterThan(0);
    expect(findResources({ query: "sound" }).length).toBeGreaterThan(0);
    expect(findResources({ category: "agent" }).every((r) => r.category === "agent")).toBe(true);
    expect(await run("search_resources", { query: "zzzz" })).toContain("Nothing for");
    await expect(run("search_resources", { category: "nada" })).rejects.toThrow("must be one of");
    const everything = await run("search_resources");
    for (const r of GAMEDEV_RESOURCES) expect(everything, r.id).toContain(r.url);
  });

  it("da las librerías con los archivos para copiar", async () => {
    const list = String(await run("get_web_libraries"));
    for (const l of READY_LIBRARIES) expect(list).toContain(`[${l.id}]`);
    for (const job of LIBRARY_JOBS) expect(await run("get_web_libraries", { job }), job).toMatch(/^- /m);
    const bloom = String(await run("get_web_libraries", { library: "postprocessing" }));
    // Trae también lo que necesita, y el import map para que se encuentren.
    expect(bloom).toMatch(/lib\/three\.module\.js .*from https:\/\/cdn\.jsdelivr\.net\/npm\/three@\d/);
    expect(bloom).toContain('<script type="importmap">{"imports":{"three":"./lib/three.module.js"}}</script>');
    await expect(run("get_web_libraries", { library: "jquery" })).rejects.toThrow("must be one of");
  });

  it("lo que dan las librerías entra en el hub y pasa check_game", () => {
    for (const library of READY_LIBRARIES) {
      const files = withNeeds(library).flatMap((l) => l.files.map((f) => ({ path: f.to, size: f.bytes })));
      const page = PAGE.replace('src="game.js"', 'type="module" src="game.js"');
      const { errors, bytes } = checkGame([{ path: "index.html", content: page }, { path: "game.js", content: library.code }, ...files]);
      expect(errors, library.id).toEqual([]);
      expect(bytes, library.id).toBeLessThan(LIMITS.buildBytes / 2);
      // Lo que importa el ejemplo está entre los archivos.
      for (const [, path] of library.code.matchAll(/from "\.\/([^"]+)"/g)) expect(files.some((f) => f.path === path), `${library.id}: ${path}`).toBe(true);
      expect(library.version, library.id).toMatch(/^\d+\.\d+\.\d+$/);
    }
  });

  it("dice cómo sumar cada servidor MCP del directorio", async () => {
    expect(MCP_RESOURCES.map((r) => r.id)).toEqual(expect.arrayContaining(["bob", "blender-mcp", "godot-mcp", "opengame-gui", "opengame-characters"]));
    const list = String(await run("get_mcp_servers"));
    for (const r of MCP_RESOURCES) {
      expect(list).toContain(`[${r.id}]`);
      expect(await run("get_mcp_servers", { id: r.id }), r.id).toContain("claude mcp add");
    }
    expect(await run("get_mcp_servers", { id: "bob" })).toContain("has not audited it");
    expect(await run("get_mcp_servers", { id: "tripo" })).toContain("spends credits");
    await expect(run("get_mcp_servers", { id: "nada" })).rejects.toThrow("must be one of");
  });

  it("avisa la licencia de los personajes de OpenGame", async () => {
    expect(await run("search_resources", { query: "opengame character" })).toContain("not even in a public repository");
  });

  it("explica cómo usar los personajes de OpenGame sin repartir sus archivos", async () => {
    const text = String(await run("get_3d_characters"));
    const { mcp, licenseUrl } = GAMEDEV_RESOURCES.find((r) => r.id === "opengame-characters")!;
    expect(text).toContain(mcp);
    expect(text).toContain(licenseUrl);
    expect(text).toContain(`${LIMITS.buildBytes / MB} MB in total and ${LIMITS.fileBytes / MB} MB per file`);
    // Los archivos se piden a OpenGame: acá no va ningún link directo a uno.
    expect(text).not.toMatch(/https:\/\/\S+\.(?:glb|fbx|zip)/);
    expect(server.instructions).toContain("get_3d_characters");
  });

  it("explica cómo generar animación propia con Ajian Motion y avisa su licencia", async () => {
    const ajian = GAMEDEV_RESOURCES.find((r) => r.id === "ajian-motion")!;
    // Está en el directorio, sin MCP (no es un servidor), y se encuentra por palabra.
    expect(ajian.mcp).toBeUndefined();
    expect(MCP_RESOURCES.map((r) => r.id)).not.toContain("ajian-motion");
    expect(await run("search_resources", { query: "ajian" })).toContain(ajian.url);
    const text = String(await run("get_character_motion"));
    expect(text).toContain(ajian.url);
    expect(text).toContain(ajian.licenseUrl!);
    // Dice qué exporta y avisa que el personaje es aparte y no comercial.
    expect(text).toContain("BVH");
    expect(text).toMatch(/noncommercial/i);
    // El personaje Ajian no se reparte: la guía no trae un link a un archivo suyo.
    expect(text).not.toMatch(/https:\/\/\S+\.ajian/);
    expect(server.instructions).toContain("get_character_motion");
  });

  it("busca modelos y cuenta cuándo hay que esperar", async () => {
    expect(await run("search_3d_models", { query: "tree" })).toContain("https://cdn.polyfork.dev/x.glb");
    await expect(run("search_3d_models", { query: "busy" })).rejects.toThrow("30 seconds");
    await expect(run("search_3d_models")).rejects.toThrow('Missing "query"');
  });

  it("entrega el juego de ejemplo entero, igual al publicado", async () => {
    const text = await run("get_starter_game");
    for (const file of STARTER_FILES) {
      expect(text).toContain(`${SITE_URL}/${STARTER_DIR}/${file}`);
      expect(text).toContain(publicText(`${STARTER_DIR}/${file}`).trimEnd());
    }
  });

  it("lista juegos y encuentra uno", async () => {
    expect(await run("list_games", { query: "2048" })).toContain(`${SITE_URL}/en/games/2048`);
    expect(await run("list_games", { query: "2048", lang: "es" })).toContain(`${SITE_URL}/es/games/2048`);
    expect(await run("list_games")).toContain(`of the ${games.length} games`);
  });

  it("lee la tabla de un día y verifica una partida", async () => {
    expect(await run("get_leaderboard")).toContain("1. 760 points in 102 moves, GAAA");
    expect(await run("get_leaderboard", { day: 1 })).toContain("no verified runs");
    await expect(run("get_leaderboard", { day: -1 })).rejects.toThrow("whole number");
    await expect(run("get_leaderboard", { game: "hextris" })).rejects.toThrow("must be one of");
    expect(await run("verify_run", { hash: RUN.toUpperCase() })).toMatch(/^OK\./);
    await expect(run("verify_run", { hash: "b".repeat(64) })).rejects.toThrow("Nothing to verify");
    await expect(run("verify_run", { hash: "../x" })).rejects.toThrow("64 hexadecimal");
  });
});

const PAGE = '<!doctype html><html lang="es"><head><meta name="viewport" content="width=device-width"><title>Faro</title></head><body><canvas></canvas><script src="game.js"></script></body></html>';
const game = (extra: GivenFile[] = [], js = 'addEventListener("pointerdown", () => {});', html = PAGE) => checkGame([{ path: "index.html", content: html }, { path: "game.js", content: js }, ...extra]);

describe("check_game", () => {
  it("el juego de ejemplo pasa sin nada que corregir", async () => {
    const files = (await readStarter()).map(({ path, text }) => ({ path, content: text }));
    expect(checkGame(files)).toMatchObject({ errors: [], warnings: [] });
  });

  it("un juego chico y sano también", () => {
    const report = game();
    expect(report.errors).toEqual([]);
    expect(report.warnings).toEqual([]);
    expect(reportText(report, 2)).toContain("Nothing to fix.");
  });

  it("ve lo que falta y lo que se pasa de tamaño", () => {
    expect(checkGame([{ path: "game.js", content: "" }]).errors.join()).toContain("no index.html");
    expect(game([], "", PAGE.replace("game.js", "gmae.js")).errors.join()).toContain("not among the files");
    expect(game([], "", PAGE.replace("game.js", "Game.js")).errors.join()).toContain("exact case");
    expect(game([], "", PAGE.replace("game.js", "/game.js")).errors.join()).toContain("starts with a slash");
    expect(game([], "", PAGE.replace("game.js", "../game.js")).errors.join()).toContain("outside the game");
    expect(game([{ path: "a.png", size: LIMITS.fileBytes + 1 }]).errors.join()).toContain("limit for one file");
    expect(game(Array.from({ length: 4 }, (_, i) => ({ path: `${i}.png`, size: 8 * MB }))).errors.join()).toContain("in total");
    expect(game([{ path: "corre.exe", size: 10 }]).errors.join()).toContain("does not accept");
    expect(game([{ path: "../fuera.png", size: 10 }]).errors.join()).toContain("does not accept");
  });

  it("ve lo que se carga de otro sitio, y no confunde un comentario ni un link", () => {
    expect(game([], "", PAGE.replace('src="game.js"', 'src="https://cdn.jsdelivr.net/npm/three.js"')).errors.join()).toContain("cdn.jsdelivr.net");
    expect(game([{ path: "a.css", content: "@import url('https://fonts.googleapis.com/css2?family=Rubik');" }]).errors.join()).toContain("fonts.googleapis.com");
    expect(game([], 'import * as T from "https://esm.sh/three"; onclick = 1').errors.join()).toContain("esm.sh");
    const clean = game([], '// ver https://cdn.jsdelivr.net/x\nconst a = "https://autor.dev"; onclick = 1');
    expect(clean.errors).toEqual([]);
    expect(clean.warnings.join()).toContain("autor.dev");
  });

  it("avisa lo que el sandbox corta", () => {
    for (const [js, word] of [["alert('perdiste')", "alert()"], ["navigator.mediaDevices.getUserMedia({})", "camera"], ["new WebSocket(u)", "Connections"], ["new SharedArrayBuffer(8)", "threads"], ["localStorage.setItem('a', 1)", "hosted-shim"], ["StellarHub.score(1)", "StellarHub?."]] as const) {
      expect(game([], `${js}; onclick = 1`).warnings.join(), js).toContain(word);
    }
  });

  it("los pedidos mal armados se explican", async () => {
    await expect(run("check_game", {})).rejects.toThrow('Send "files"');
    await expect(run("check_game", { files: [{}] })).rejects.toThrow('no "path"');
    await expect(run("check_game", { files: [{ path: "a.js", content: 1 }] })).rejects.toThrow("must be the text");
    expect(await run("check_game", { files: [{ path: "./index.html", content: PAGE.replace("<script src=\"game.js\"></script>", "") }] })).not.toContain("no index.html");
  });
});

describe("el pedido para copiar", () => {
  it("lleva la idea, la conexión y una salida sin MCP, en los dos idiomas", () => {
    for (const lang of LOCALES) {
      const prompt = buildPrompt({ idea: "  Un farero\n que sopla ", lang });
      expect(prompt).toContain("Un farero que sopla");
      expect(prompt).toContain(MCP_URL);
      expect(prompt).toContain("llms.txt");
      for (const name of ["get_game_guide", "search_resources", "search_3d_models", "get_3d_characters", "get_web_libraries", "get_starter_game", "check_game"]) {
        expect(prompt).toContain(name);
        expect(server.tools.some((t) => t.name === name)).toBe(true);
      }
      expect(verifiedPrompt({ rules: "", lang })).toContain("get_stellar_guide");
      expect(buildPrompt({ idea: "a".repeat(MAX_IDEA * 2), lang }).length).toBeLessThan(MAX_IDEA + 2000);
    }
  });

  it("cada agente tiene sus pasos y la dirección del servidor", () => {
    for (const client of CLIENTS) {
      expect(client.code).toContain(MCP_URL);
      for (const lang of LOCALES) expect(getDictionary(lang).create.clients[client.id].length, client.id).toBeGreaterThan(0);
    }
    expect(JSON.parse(CLIENTS.find((c) => c.id === "vscode")!.code).mcpServers).toBeTruthy();
  });
});

describe("el prompt para reusar librerías", () => {
  it("reparte cada tarea a una librería, manda a buscarla al hub y acredita a @Linwzot", () => {
    for (const lang of LOCALES) {
      const prompt = buildFromLibrariesPrompt({ idea: "", lang });
      // El reparto del ejemplo de carreras nombra las librerías del post.
      for (const lib of ["Three.js", "Rapier", "Procedural Terrains", "EZ-Tree", "Postprocessing", "ZzFX", "Camera Controls", "nipplejs"]) expect(prompt, `${lang}: ${lib}`).toContain(lib);
      // Los archivos se traen con las herramientas del hub, que existen, no con links sueltos.
      for (const tool of ["get_web_libraries", "search_resources", "get_mcp_servers", "generate_sound", "check_game"]) {
        expect(prompt, `${lang}: ${tool}`).toContain(tool);
        expect(server.tools.some((t) => t.name === tool), tool).toBe(true);
      }
      expect(prompt).toContain(MCP_URL);
      expect(prompt).toContain("llms.txt");
      // Avisa la licencia restrictiva de LYGIA y el sandbox que deja un juego subido de a uno.
      expect(prompt).toContain("LYGIA");
      expect(prompt).toContain("Trystero");
      expect(prompt).toContain(LINWZOT_POST);
      expect(prompt).not.toMatch(/[–—]/);
    }
    // Toma una idea propia, la recorta y no duplica la lista de las 20 librerías.
    expect(buildFromLibrariesPrompt({ idea: "  un juego de naves\n ", lang: "es" })).toContain("un juego de naves");
    expect(buildFromLibrariesPrompt({ idea: "a".repeat(MAX_IDEA * 2), lang: "en" }).length).toBeLessThan(MAX_IDEA + 2500);
  });

  it("el servidor lista sus prompts y los arma, con un esquema cerrado", () => {
    expect(server.prompts.map((p) => p.name)).toEqual(expect.arrayContaining(["create_game", "add_verified_scores", "build_from_libraries"]));
    expect(new Set(server.prompts.map((p) => p.name)).size).toBe(server.prompts.length);
    for (const prompt of server.prompts) {
      expect(prompt.name).toMatch(/^[a-z][a-z0-9_]{2,40}$/);
      expect(prompt.description.length, prompt.name).toBeGreaterThan(40);
      for (const lang of LOCALES) expect(typeof prompt.build({ lang }), prompt.name).toBe("string");
    }
  });
});

describe("los textos para agentes", () => {
  it("la guía dice los mismos topes que la subida", () => {
    const guide = publicText(DOCS.guide);
    expect(guide).toContain(`${LIMITS.buildBytes / MB} MB in total, ${LIMITS.fileBytes / MB} MB per file, ${LIMITS.files} files`);
    expect(guide).toContain(`a title (${TEXT_LIMITS.title} characters)`);
    expect(guide).toContain(`(${TEXT_LIMITS.tagline})`);
    expect(guide).toContain(`a description (${TEXT_LIMITS.description.toLocaleString("en")})`);
    expect(guide).toContain(`the controls (${TEXT_LIMITS.controls})`);
  });

  it("nombran sólo herramientas que existen", () => {
    // Las de la base de personajes de OpenGame, que nombra su guía.
    const openGame = ["search_characters", "get_character", "list_animations"];
    const names = new Set([...server.tools.map((t) => t.name), ...openGame]);
    for (const file of AGENT_TEXTS) for (const [, name] of publicText(file).matchAll(/`((?:get|search|check|list|verify)_[a-z0-9_]+)`/g)) expect(names.has(name), `${file}: ${name}`).toBe(true);
  });

  it("los links al hub llevan a algo que existe", () => {
    for (const file of AGENT_TEXTS) {
      for (const [, path] of publicText(file).matchAll(/https:\/\/stellargame\.vercel\.app(\/[\w./-]*)?/g)) {
        const clean = (path ?? "/").replace(/[.,:]+$/, "");
        const exists =
          existsSync(`public${clean}`) ||
          ["/", "/es", "/en", "/mcp", "/agents/resources.md"].includes(clean) ||
          existsSync(`src/app/[lang]/(hub)${clean.replace(/^\/(es|en)/, "")}/page.tsx`);
        expect(exists, `${file}: ${clean}`).toBe(true);
      }
      for (const [, path] of publicText(file).matchAll(/github\.com\/Bitcoindefi\/stellar-game-hub\/blob\/main\/([\w./-]+?)[).\s]*$/gm)) expect(existsSync(path), `${file}: ${path}`).toBe(true);
    }
  });

  it("no llevan rayas largas", async () => {
    const prompts = LOCALES.flatMap((lang) => [buildPrompt({ idea: "", lang }), verifiedPrompt({ rules: "", lang }), buildFromLibrariesPrompt({ idea: "", lang })]);
    const texts = [...AGENT_TEXTS.map(publicText), directoryText(), ...server.tools.map((t) => t.description), ...server.prompts.map((p) => p.description), server.instructions, ...prompts, ...READY_LIBRARIES.flatMap((l) => [l.pick, l.code, ...(l.notes ?? [])])];
    for (const text of texts) expect(text).not.toMatch(/[\u2013\u2014]/);
  });

  it("el directorio sale también en Markdown", async () => {
    const response = resourcesMd();
    expect(response.headers.get("content-type")).toContain("text/markdown");
    expect(await response.text()).toBe(directoryText());
  });
});

describe("la ruta /mcp", () => {
  it("el proxy de idioma no la toca, y sí a las páginas parecidas", () => {
    const pages = pathToRegexp(proxyConfig.matcher[0]);
    expect(pages.test("/mcp")).toBe(false);
    for (const p of ["/mcpx", "/es/mcp", "/crear"]) expect(pages.test(p), p).toBe(true);
  });

  it("acepta cualquier sitio y rechaza un origen que no lo es", () => {
    for (const origin of [null, "https://claude.ai", "http://localhost:6274"]) expect(originAllowed(origin), String(origin)).toBe(true);
    for (const origin of ["null", "", "claude.ai", "file://", "https://claude.ai/x", "javascript:alert(1)"]) expect(originAllowed(origin), origin).toBe(false);
    expect(CORS["Access-Control-Allow-Origin"]).toBe("*");
  });

  it("corta un pedido pasado de tamaño, diga lo que diga", async () => {
    const request = (body: string) => new Request("https://x.dev/mcp", { method: "POST", body });
    expect(await readBody(request("ñandú"), 10)).toBe("ñandú");
    expect(await readBody(request("a".repeat(11)), 10)).toBeNull();
    const lying = { headers: new Headers({ "content-length": "1" }), body: new Response("a".repeat(50)).body } as unknown as Request;
    expect(await readBody(lying, 10)).toBeNull();
  });
});
