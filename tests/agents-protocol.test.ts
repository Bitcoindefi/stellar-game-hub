import { describe, expect, it, vi } from "vitest";
import { handleMcp, ToolError, type McpServer } from "@/lib/agents/protocol";

const server: McpServer = {
  info: { name: "prueba", title: "Prueba", version: "1.0.0", websiteUrl: "https://example.com" },
  instructions: "Read the guide first.",
  tools: [
    { name: "echo", title: "Echo", description: "Repeats", inputSchema: { type: "object" }, run: async (args) => `dijo ${String(args.text)}` },
    { name: "picky", title: "Picky", description: "Complains", inputSchema: { type: "object" }, run: async () => { throw new ToolError("Missing text."); } },
    { name: "broken", title: "Broken", description: "Fails", inputSchema: { type: "object" }, run: async () => { throw new Error("clave interna"); } },
  ],
  prompts: [{ name: "hola", title: "Hola", description: "Saluda", arguments: [{ name: "quien", description: "A quién", required: true }], build: ({ quien }) => `Hola, ${quien}` }],
  resources: [{ uri: "hub://guide", name: "guide", title: "Guía", description: "La guía", mimeType: "text/markdown", read: async () => "# Guía" }],
};

type Body = { id?: unknown; result?: Record<string, unknown>; error?: { code: number; message: string; data?: Record<string, unknown> } };

const VERSION = "2026-07-28";

/** Un pedido de la generación actual, con su versión en `_meta` y en los encabezados. */
async function modern(method: string, params: Record<string, unknown> = {}, headers: Record<string, string> = {}) {
  const name = params.name ?? params.uri;
  const given = new Headers({ "MCP-Protocol-Version": VERSION, "Mcp-Method": method, ...(typeof name === "string" ? { "Mcp-Name": name } : {}), ...headers });
  const reply = await handleMcp(server, given, JSON.stringify({ jsonrpc: "2.0", id: 1, method, params: { ...params, _meta: { "io.modelcontextprotocol/protocolVersion": VERSION } } }));
  return { status: reply.status, body: reply.body as Body };
}

/** Uno de las anteriores. */
async function legacy(method: string, params?: unknown, version: string | null = "2025-06-18") {
  const reply = await handleMcp(server, new Headers(version ? { "MCP-Protocol-Version": version } : {}), JSON.stringify({ jsonrpc: "2.0", id: "a", method, params }));
  return { status: reply.status, body: reply.body as Body };
}

const raw = (body: string) => handleMcp(server, new Headers(), body);

describe("MCP, la generación actual", () => {
  it("server/discover dice versiones, capacidades y quién es", async () => {
    const { status, body } = await modern("server/discover");
    expect(status).toBe(200);
    expect(body.result).toMatchObject({ resultType: "complete", cacheScope: "public", instructions: server.instructions, capabilities: { tools: {}, prompts: {}, resources: {} } });
    expect(body.result!.supportedVersions).toContain(VERSION);
    expect(body.result!.ttlMs).toBeGreaterThan(0);
  });

  it("lista las herramientas como de sólo lectura", async () => {
    const { body } = await modern("tools/list");
    const tools = body.result!.tools as { name: string; annotations: Record<string, unknown> }[];
    expect(tools.map((t) => t.name)).toEqual(["echo", "picky", "broken"]);
    for (const tool of tools) expect(tool.annotations).toMatchObject({ readOnlyHint: true, destructiveHint: false });
  });

  it("llama a una herramienta", async () => {
    const { body } = await modern("tools/call", { name: "echo", arguments: { text: "hola" } });
    expect(body.result).toMatchObject({ resultType: "complete", isError: false, content: [{ type: "text", text: "dijo hola" }] });
    expect(body.result).not.toHaveProperty("ttlMs");
  });

  it("acepta el nombre en base64 en el encabezado", async () => {
    const { status } = await modern("tools/call", { name: "echo", arguments: {} }, { "Mcp-Name": `=?base64?${btoa("echo")}?=` });
    expect(status).toBe(200);
  });

  it("rechaza los encabezados que no coinciden con el pedido", async () => {
    const wrong: Record<string, string>[] = [{ "Mcp-Method": "tools/list" }, { "Mcp-Name": "otra" }, { "MCP-Protocol-Version": "2025-06-18" }];
    for (const headers of wrong) {
      const { status, body } = await modern("tools/call", { name: "echo" }, headers);
      expect(status, JSON.stringify(headers)).toBe(400);
      expect(body.error!.code).toBe(-32020);
    }
  });

  it("rechaza una versión que no conoce y dice cuáles sí", async () => {
    const reply = await handleMcp(server, new Headers({ "MCP-Protocol-Version": "2031-01-01", "Mcp-Method": "tools/list" }), JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: { _meta: { "io.modelcontextprotocol/protocolVersion": "2031-01-01" } } }));
    expect(reply.status).toBe(400);
    expect((reply.body as Body).error).toMatchObject({ code: -32022, data: { requested: "2031-01-01" } });
  });

  it("un método que no existe es 404", async () => {
    const { status, body } = await modern("tasks/list");
    expect(status).toBe(404);
    expect(body.error!.code).toBe(-32601);
  });
});

describe("MCP, las generaciones anteriores", () => {
  it("initialize acuerda la versión que pide el cliente, si la conoce", async () => {
    expect((await legacy("initialize", { protocolVersion: "2025-06-18" }, null)).body.result).toMatchObject({ protocolVersion: "2025-06-18", serverInfo: { name: "prueba" } });
    expect((await legacy("initialize", { protocolVersion: "1999-01-01" }, null)).body.result!.protocolVersion).toBe("2025-11-25");
  });

  it("contesta sin los campos nuevos", async () => {
    for (const method of ["ping", "tools/list", "prompts/list", "resources/list", "resources/templates/list"]) {
      const { status, body } = await legacy(method);
      expect(status, method).toBe(200);
      expect(body.result, method).not.toHaveProperty("resultType");
    }
  });

  it("funciona sin encabezado de versión, y un método desconocido es un error con 200", async () => {
    expect((await legacy("tools/list", undefined, null)).status).toBe(200);
    const { status, body } = await legacy("nada");
    expect(status).toBe(200);
    expect(body.error!.code).toBe(-32601);
  });
});

describe("MCP, errores y casos raros", () => {
  it("un error que el agente puede corregir llega con su texto; uno nuestro, no", async () => {
    expect((await modern("tools/call", { name: "picky" })).body.result).toMatchObject({ isError: true, content: [{ text: "Missing text." }] });
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const { body } = await modern("tools/call", { name: "broken" });
    expect(body.result!.isError).toBe(true);
    expect(JSON.stringify(body)).not.toContain("clave interna");
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });

  it("herramienta, prompt o documento desconocido", async () => {
    expect((await modern("tools/call", { name: "nada" })).body.error!.code).toBe(-32602);
    expect((await modern("prompts/get", { name: "nada" })).body.error!.code).toBe(-32602);
    expect((await modern("resources/read", { uri: "hub://nada" })).body.error!.code).toBe(-32602);
    expect((await legacy("resources/read", { uri: "hub://nada" })).body.error!.code).toBe(-32002);
  });

  it("prompts y documentos", async () => {
    expect((await modern("prompts/get", { name: "hola", arguments: { quien: "Ana" } })).body.result!.messages).toEqual([{ role: "user", content: { type: "text", text: "Hola, Ana" } }]);
    expect((await modern("prompts/get", { name: "hola" })).body.error!.code).toBe(-32602);
    expect((await modern("resources/read", { uri: "hub://guide" })).body.result!.contents).toEqual([{ uri: "hub://guide", mimeType: "text/markdown", text: "# Guía" }]);
  });

  it("los avisos se aceptan sin respuesta", async () => {
    expect(await raw(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }))).toEqual({ status: 202, body: null });
  });

  it("lo que no es un mensaje JSON-RPC es 400", async () => {
    for (const body of ["", "{", "[]", "null", '"a"', '{"id":1}', '{"jsonrpc":"2.0","id":1}', '{"jsonrpc":"2.0","id":{},"method":"ping"}', '[{"jsonrpc":"2.0","id":1,"method":"ping"}]']) {
      expect((await raw(body)).status, body).toBe(400);
    }
  });
});
