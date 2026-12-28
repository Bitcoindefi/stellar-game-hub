/**
 * El protocolo MCP por HTTP (Streamable HTTP), sin red ni archivos: recibe los
 * encabezados y el texto de un pedido, y devuelve el estado y el JSON de la
 * respuesta. Lo que ofrece el servidor (herramientas, prompts, documentos) entra
 * por parámetro, desde server.ts.
 *
 * Es un servidor sin sesiones y de sólo lectura, así que alcanza con contestar
 * cada pedido por separado. Habla con dos generaciones de clientes:
 *
 *  - La actual (2026-07-28): cada pedido dice su versión en `_meta` y en los
 *    encabezados, y se descubre todo con `server/discover`.
 *  - Las anteriores (hasta 2025-11-25): saludan con `initialize` y después mandan
 *    la versión acordada en un encabezado.
 *
 * Especificación: https://modelcontextprotocol.io/specification
 */

export const MODERN_VERSIONS: readonly string[] = ["2026-07-28"];
export const LEGACY_VERSIONS: readonly string[] = ["2025-11-25", "2025-06-18", "2025-03-26"];

const META_VERSION = "io.modelcontextprotocol/protocolVersion";
const META_SERVER = "io.modelcontextprotocol/serverInfo";
/** Cuánto puede guardar un cliente las listas y los documentos: cambian con cada deploy. */
const TTL_MS = 3_600_000;

type Json = Record<string, unknown>;

export type Tool = {
  name: string;
  title: string;
  description: string;
  inputSchema: Json;
  /** Lo que contesta, en texto. Un `ToolError` es algo que el agente puede corregir. */
  run(args: Json): Promise<string>;
  /** Falso si no sale del hub. Sólo es informativo. */
  openWorld?: boolean;
};

export type Prompt = {
  name: string;
  title: string;
  description: string;
  arguments: { name: string; description: string; required?: boolean }[];
  build(args: Record<string, string>): string;
};

export type Resource = { uri: string; name: string; title: string; description: string; mimeType: string; read(): Promise<string> };

export type McpServer = {
  info: { name: string; title: string; version: string; websiteUrl: string };
  instructions: string;
  tools: readonly Tool[];
  prompts: readonly Prompt[];
  resources: readonly Resource[];
};

/** Un error que se le cuenta al agente para que lo corrija y vuelva a probar. */
export class ToolError extends Error {}

/** Un error del protocolo, con el estado HTTP que le toca. */
class RpcError extends Error {
  constructor(
    readonly code: number,
    message: string,
    readonly status = 200,
    readonly data?: Json,
  ) {
    super(message);
  }
}

export type Reply = { status: number; body: Json | null };

const isObject = (value: unknown): value is Json => typeof value === "object" && value !== null && !Array.isArray(value);
const isId = (value: unknown): value is string | number => typeof value === "string" || (typeof value === "number" && Number.isInteger(value));

const failure = (id: unknown, error: RpcError): Reply => ({
  status: error.status,
  body: { jsonrpc: "2.0", ...(isId(id) ? { id } : { id: null }), error: { code: error.code, message: error.message, ...(error.data ? { data: error.data } : {}) } },
});

/** El valor de un encabezado que puede venir en base64 (`=?base64?...?=`), si trae letras fuera de ASCII. */
function headerText(value: string | null): string | null {
  const encoded = value && /^=\?base64\?([A-Za-z0-9+/=]*)\?=$/.exec(value)?.[1];
  if (encoded === null || encoded === undefined || encoded === "") return value;
  try {
    return new TextDecoder().decode(Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0)));
  } catch {
    return null;
  }
}

/** Qué parámetro repite el encabezado `Mcp-Name`, en los métodos que lo piden. */
const NAMED: Record<string, string> = { "tools/call": "name", "prompts/get": "name", "resources/read": "uri" };

/** De qué generación es el pedido. Tira si dice cosas distintas en el cuerpo y en los encabezados. */
function isModern(method: string, params: Json, headers: Headers): boolean {
  // `initialize` sólo existe en las versiones anteriores.
  if (method === "initialize") return false;
  const header = headers.get("mcp-protocol-version");
  const meta = isObject(params._meta) ? params._meta[META_VERSION] : undefined;
  if (meta === undefined) {
    if (header === null || LEGACY_VERSIONS.includes(header)) return false;
    if (MODERN_VERSIONS.includes(header)) throw new RpcError(-32020, `Missing _meta["${META_VERSION}"]`, 400);
    throw unsupported(header);
  }
  if (typeof meta !== "string") throw new RpcError(-32602, `_meta["${META_VERSION}"] must be a string`, 400);
  if (header !== meta) throw new RpcError(-32020, "The MCP-Protocol-Version header does not match the request", 400);
  if (!MODERN_VERSIONS.includes(meta)) throw unsupported(meta);
  if (headers.get("mcp-method") !== method) throw new RpcError(-32020, "The Mcp-Method header does not match the request", 400);
  const named = NAMED[method];
  if (named && headerText(headers.get("mcp-name")) !== params[named]) throw new RpcError(-32020, "The Mcp-Name header does not match the request", 400);
  return true;
}

const unsupported = (requested: string) =>
  new RpcError(-32022, "Unsupported protocol version", 400, { supported: [...MODERN_VERSIONS, ...LEGACY_VERSIONS], requested });

const describeTool = ({ name, title, description, inputSchema, openWorld }: Tool): Json => ({
  name,
  title,
  description,
  inputSchema,
  annotations: { title, readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: openWorld ?? false },
});
const describePrompt = ({ name, title, description, arguments: args }: Prompt): Json => ({ name, title, description, arguments: args });
const describeResource = ({ uri, name, title, description, mimeType }: Resource): Json => ({ uri, name, title, description, mimeType });

const capabilities = { tools: {}, prompts: {}, resources: {} };

async function callTool(server: McpServer, params: Json): Promise<Json> {
  const tool = server.tools.find((t) => t.name === params.name);
  if (!tool) throw new RpcError(-32602, `Unknown tool: ${String(params.name)}`);
  const args = params.arguments ?? {};
  if (!isObject(args)) throw new RpcError(-32602, "arguments must be an object");
  try {
    return { content: [{ type: "text", text: await tool.run(args) }], isError: false };
  } catch (e) {
    if (!(e instanceof ToolError)) console.error(`MCP, ${tool.name}:`, e);
    const text = e instanceof ToolError ? e.message : "Something failed on our side. Try again in a minute.";
    return { content: [{ type: "text", text }], isError: true };
  }
}

function getPrompt(server: McpServer, params: Json): Json {
  const prompt = server.prompts.find((p) => p.name === params.name);
  if (!prompt) throw new RpcError(-32602, `Unknown prompt: ${String(params.name)}`);
  const given = isObject(params.arguments) ? params.arguments : {};
  const args = Object.fromEntries(Object.entries(given).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
  for (const { name, required } of prompt.arguments) if (required && !args[name]?.trim()) throw new RpcError(-32602, `Missing argument: ${name}`);
  return { description: prompt.description, messages: [{ role: "user", content: { type: "text", text: prompt.build(args) } }] };
}

/** El resultado de cada método. `cacheable`: en la generación actual lleva por cuánto se puede guardar. */
async function dispatch(server: McpServer, method: string, params: Json, modern: boolean): Promise<{ result: Json; cacheable?: boolean }> {
  switch (method) {
    case "server/discover":
      if (!modern) break;
      return {
        cacheable: true,
        result: {
          supportedVersions: [...MODERN_VERSIONS, ...LEGACY_VERSIONS],
          capabilities,
          instructions: server.instructions,
          _meta: { [META_SERVER]: server.info },
        },
      };
    case "initialize": {
      const asked = params.protocolVersion;
      const protocolVersion = typeof asked === "string" && LEGACY_VERSIONS.includes(asked) ? asked : LEGACY_VERSIONS[0];
      return { result: { protocolVersion, capabilities, serverInfo: server.info, instructions: server.instructions } };
    }
    case "ping":
      return { result: {} };
    case "tools/list":
      return { cacheable: true, result: { tools: server.tools.map(describeTool) } };
    case "tools/call":
      return { result: await callTool(server, params) };
    case "prompts/list":
      return { cacheable: true, result: { prompts: server.prompts.map(describePrompt) } };
    case "prompts/get":
      return { result: getPrompt(server, params) };
    case "resources/list":
      return { cacheable: true, result: { resources: server.resources.map(describeResource) } };
    case "resources/templates/list":
      return { cacheable: true, result: { resourceTemplates: [] } };
    case "resources/read": {
      const resource = server.resources.find((r) => r.uri === params.uri);
      if (!resource) throw new RpcError(modern ? -32602 : -32002, "Resource not found", 200, { uri: String(params.uri) });
      return { cacheable: true, result: { contents: [{ uri: resource.uri, mimeType: resource.mimeType, text: await resource.read() }] } };
    }
  }
  throw new RpcError(-32601, `Method not found: ${method}`, modern ? 404 : 200);
}

/** Contesta un POST. `body` es el texto tal como llegó. */
export async function handleMcp(server: McpServer, headers: Headers, body: string): Promise<Reply> {
  let message: unknown;
  try {
    message = JSON.parse(body);
  } catch {
    return failure(null, new RpcError(-32700, "Parse error", 400));
  }
  if (!isObject(message) || message.jsonrpc !== "2.0") return failure(null, new RpcError(-32600, "Send one JSON-RPC 2.0 message per request", 400));
  const { id, method } = message;
  // Una respuesta a algo que este servidor no preguntó, o un aviso: no se contesta.
  if (typeof method !== "string") return "result" in message || "error" in message ? { status: 202, body: null } : failure(id, new RpcError(-32600, "Missing method", 400));
  if (id === undefined) return { status: 202, body: null };
  if (!isId(id)) return failure(null, new RpcError(-32600, "The id must be a string or an integer", 400));

  const params = message.params ?? {};
  try {
    if (!isObject(params)) throw new RpcError(-32602, "params must be an object");
    const modern = isModern(method, params, headers);
    const { result, cacheable } = await dispatch(server, method, params, modern);
    const extra = modern ? { resultType: "complete", ...(cacheable ? { ttlMs: TTL_MS, cacheScope: "public" } : {}) } : {};
    return { status: 200, body: { jsonrpc: "2.0", id, result: { ...result, ...extra } } };
  } catch (e) {
    if (e instanceof RpcError) return failure(id, e);
    console.error(`MCP, ${method}:`, e);
    return failure(id, new RpcError(-32603, "Internal error", 500));
  }
}
