import { readFileSync } from "node:fs";
import jsfxr from "jsfxr";
import { describe, expect, it } from "vitest";
import nextConfig from "../next.config";
import { GET as getSound } from "@/app/api/sfx/[file]/route";
import { DELETE, GET, OPTIONS, POST } from "@/app/api/mcp/route";
import { GET as llms } from "@/app/llms.txt/route";
import { guideEntry, parseEntries } from "@/lib/gamedev/guide";
import { GAMEDEV_RESOURCES } from "@/lib/gamedev/resources";
import { LOCAL_MCP, claudeAddCommand, runsOn } from "@/lib/gamedev/setup";
import { SOUND_KINDS, newSound, parseSound, renderWav, type SoundKind } from "@/lib/gamedev/sfx";
import { MCP_CLIENTS, MCP_URL } from "@/lib/mcp/connect";
import { GUIDE_TOPICS, hubGuide } from "@/lib/mcp/hub-guide";
import { resourceText } from "@/lib/mcp/server";
import { LIMITS, MB } from "@/lib/studio/limits";

const MODERN = "2026-07-28";
const ORIGIN = "https://hub.test";

type Rpc = { result?: Record<string, unknown>; error?: { code: number; message: string } };

function post(body: unknown, headers: Record<string, string> = {}) {
  return POST(
    new Request(`${ORIGIN}/api/mcp`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream", ...headers },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

/** Un pedido como los de la revisión 2026-07-28: sin handshake, con la versión en cada uno. */
async function rpc(method: string, params: Record<string, unknown> = {}): Promise<Rpc> {
  const res = await post(
    {
      jsonrpc: "2.0",
      id: 1,
      method,
      params: {
        ...params,
        _meta: {
          "io.modelcontextprotocol/protocolVersion": MODERN,
          "io.modelcontextprotocol/clientInfo": { name: "test", version: "1" },
          "io.modelcontextprotocol/clientCapabilities": {},
        },
      },
    },
    { "MCP-Protocol-Version": MODERN, "Mcp-Method": method, ...(params.name ? { "Mcp-Name": String(params.name) } : {}) },
  );
  return (await res.json()) as Rpc;
}

async function call(name: string, args: Record<string, unknown> = {}) {
  const { result, error } = await rpc("tools/call", { name, arguments: args });
  expect(error, name).toBeUndefined();
  const { content, isError } = result as { content: { text: string }[]; isError?: boolean };
  return { text: content[0].text, isError: isError === true };
}

const sound = (file: string) => getSound(new Request(`${ORIGIN}/api/sfx/${file}`), { params: Promise.resolve({ file }) });

describe("la guía como datos", () => {
  it("explica todos los recursos: qué es y cómo usarlo en el hub", () => {
    for (const r of GAMEDEV_RESOURCES) {
      const entry = guideEntry(r);
      expect(entry, r.id).not.toBeNull();
      expect(entry!.what.length, r.id).toBeGreaterThan(20);
      expect(entry!.inHub.length, r.id).toBeGreaterThan(20);
    }
  });

  it("los links relativos salen completos y los bloques de código, enteros", () => {
    const text = GAMEDEV_RESOURCES.map((r) => guideEntry(r)!.inHub).join("\n");
    expect(text).not.toMatch(/\]\((\.\.|#)/);
    const godot = guideEntry(GAMEDEV_RESOURCES.find((r) => r.id === "godot-mcp")!)!.inHub;
    expect(godot).toMatch(/```sh\nclaude mcp add godot .*\n```/);
  });

  it("el texto de un recurso termina donde empieza lo siguiente", () => {
    const md = "1. **Uno** — <https://uno.test>\n   Qué es.\n   *En el hub:* así.\n\n2. **Dos** — <https://dos.test>\n   Otro.\n\nUn párrafo suelto.\n";
    expect([...parseEntries(md)]).toEqual([
      ["https://uno.test", { what: "Qué es.", inHub: "así." }],
      ["https://dos.test", { what: "Otro.", inHub: "" }],
    ]);
  });

  it("viaja con el servidor", () => {
    for (const files of Object.values(nextConfig.outputFileTracingIncludes as Record<string, string[]>)) for (const file of files) expect(readFileSync(file, "utf8")).toContain("# Recursos");
    expect(Object.keys(nextConfig.outputFileTracingIncludes!)).toEqual(["/api/mcp", "/llms.txt"]);
  });
});

describe("dónde corre cada recurso", () => {
  it("los servidores MCP locales tienen el mismo comando que la guía", () => {
    for (const [id, mcp] of Object.entries(LOCAL_MCP)) {
      const resource = GAMEDEV_RESOURCES.find((r) => r.id === id);
      expect(resource, id).toBeDefined();
      expect(runsOn(resource!)).toBe("mcp-server");
      expect(resourceText(resource!)).toContain(claudeAddCommand(mcp));
    }
    expect(guideEntry(GAMEDEV_RESOURCES.find((r) => r.id === "godot-mcp")!)!.inHub).toContain(LOCAL_MCP["godot-mcp"].config.args.join(" "));
  });

  it("un recurso nuevo cae en el caso de su categoría", () => {
    const base = { id: "nuevo", name: "Nuevo", source: "hub" } as const;
    expect(runsOn({ ...base, url: "https://github.com/a/b", category: "godot" })).toBe("godot-addon");
    expect(runsOn({ ...base, url: "https://github.com/a/b", category: "audio" })).toBe("local-tool");
    expect(runsOn({ ...base, url: "https://nuevo.test", category: "audio" })).toBe("website");
  });
});

describe("servidor MCP", () => {
  it("muestra sus cuatro herramientas, de sólo lectura", async () => {
    const { result } = await rpc("tools/list");
    const tools = result!.tools as { name: string; annotations: { readOnlyHint: boolean } }[];
    expect(tools.map((t) => t.name)).toEqual(["list_resources", "get_resource", "generate_sound", "hub_guide"]);
    for (const t of tools) expect(t.annotations.readOnlyHint, t.name).toBe(true);
  });

  it("atiende también a los agentes con una versión anterior", async () => {
    const res = await post({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "viejo", version: "1" } } });
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('"protocolVersion":"2025-06-18"');
  });

  it("lista todos los recursos y filtra por categoría", async () => {
    const all = await call("list_resources");
    for (const r of GAMEDEV_RESOURCES) expect(all.text, r.id).toContain(`\`${r.id}\``);
    const audio = await call("list_resources", { category: "audio" });
    expect(audio.text).toContain("`beepbox`");
    expect(audio.text).not.toContain("`lospec`");
  });

  it("da los pasos de cada recurso", async () => {
    for (const r of GAMEDEV_RESOURCES) {
      const { text, isError } = await call("get_resource", { id: r.id });
      expect(isError, r.id).toBe(false);
      expect(text, r.id).toContain(r.url);
    }
  });

  it("un id que no existe es un error que dice cuáles valen", async () => {
    const { text, isError } = await call("get_resource", { id: "no-existe" });
    expect(isError).toBe(true);
    expect(text).toContain("lospec");
  });

  it("genera sonidos que se pueden bajar del mismo sitio, y variaciones", async () => {
    const { text } = await call("generate_sound", { kind: "jump", count: 2 });
    const urls = [...text.matchAll(/WAV: (\S+)/g)].map((m) => m[1]);
    expect(urls).toHaveLength(2);
    for (const url of urls) {
      expect(url.startsWith(`${ORIGIN}/api/sfx/`)).toBe(true);
      expect((await sound(url.split("/").pop()!)).status).toBe(200);
    }
    const code = /Code: (\S+)/.exec(text)![1];
    expect((await call("generate_sound", { variation_of: code, count: 1 })).isError).toBe(false);
    expect((await call("generate_sound", { variation_of: "x" })).isError).toBe(true);
    expect((await call("generate_sound")).isError).toBe(true);
  });

  it("la guía del hub dice los topes de verdad y encuentra sus secciones", async () => {
    const { text } = await call("hub_guide", { topic: "publish" });
    expect(text).toContain(`${LIMITS.buildBytes / MB} MB`);
    expect(text).toContain(`${LIMITS.files} files`);
    for (const topic of GUIDE_TOPICS) expect(hubGuide(topic), topic).toMatch(/^#+ .+\n/);
    expect(hubGuide("godot")).toContain("Renderer Compatibility");
  });

  it("no deja conexiones abiertas, no acepta pedidos enormes y no usa sesiones", async () => {
    expect((await rpc("subscriptions/listen", { notifications: { toolsListChanged: true } })).error?.message).toContain("limit");
    expect((await post("a".repeat(70_000))).status).toBe(413);
    expect((await GET(new Request(`${ORIGIN}/api/mcp`))).status).toBe(405);
    expect((await DELETE(new Request(`${ORIGIN}/api/mcp`, { method: "DELETE" }))).status).toBe(405);
    expect(OPTIONS().headers.get("Access-Control-Allow-Origin")).toBe("*");
  });
});

describe("sonidos", () => {
  it("cada tipo da un WAV que se oye", () => {
    for (const kind of Object.keys(SOUND_KINDS) as SoundKind[]) {
      const wav = renderWav(parseSound(newSound({ kind }).code)!);
      expect(String.fromCharCode(...wav.slice(0, 4)), kind).toBe("RIFF");
      const samples = new Int16Array(wav.buffer, 44);
      expect(samples.length * 2, kind).toBe(new DataView(wav.buffer).getUint32(40, true));
      expect(samples.reduce((max, s) => Math.max(max, Math.abs(s)), 0), kind).toBeGreaterThan(1000);
    }
  });

  it("una variación cambia algo que se oye", () => {
    const original = parseSound(newSound({ kind: "jump" }).code)!;
    for (let i = 0; i < 40; i++) {
      const varied = parseSound(newSound({ variationOf: original }).code)!;
      const changed = ["p_base_freq", "p_freq_ramp", "p_env_sustain", "p_env_decay"].map((name) => Math.abs(Number(varied[name]) - Number(original[name])));
      expect(Math.max(...changed)).toBeGreaterThan(0.02);
    }
  });

  it("un código con números que no son números no llega a sintetizarse", async () => {
    const def = jsfxr.sfxr.generate("jump");
    for (const bad of [NaN, Infinity]) expect(parseSound(jsfxr.sfxr.b58encode({ ...def, p_env_decay: bad }))).toBeNull();
    expect(parseSound(jsfxr.sfxr.b58encode({ ...def, wave_type: 9 }))).toBeNull();
    for (const file of ["", "x.wav", "../../etc/passwd.wav", `${"z".repeat(200)}.wav`, newSound({ kind: "coin" }).code]) expect((await sound(file)).status, file).toBe(404);
  });

  it("lo que se pasa de rango se recorta: ninguno dura más de lo que permite jsfxr", () => {
    const def = parseSound(jsfxr.sfxr.b58encode({ ...jsfxr.sfxr.generate("jump"), p_env_sustain: 5000 }))!;
    expect(def.p_env_sustain).toBe(1);
    expect(renderWav(def).length).toBeLessThan(700_000);
  });
});

describe("cómo se conecta un agente", () => {
  it("cada opción usa la dirección del servidor, y llms.txt las tiene todas", async () => {
    const text = await llms().text();
    expect(MCP_URL).toMatch(/^https:\/\//);
    for (const c of MCP_CLIENTS) {
      expect(c.code, c.id).toContain(MCP_URL);
      expect(text, c.id).toContain(c.code);
    }
    for (const r of GAMEDEV_RESOURCES) expect(text, r.id).toContain(`\`${r.id}\``);
  });
});
