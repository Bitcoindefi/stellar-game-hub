import { handleMcp } from "@/lib/mcp/server";

/**
 * El servidor MCP del hub (ver src/lib/mcp/server.ts).
 *
 * Acepta cualquier `Origin` a propósito. La spec pide validarlo para que una
 * página no llegue a un servidor local o a la sesión de alguien: acá no hay
 * sesión ni cookies, y todo lo que responde es público.
 */
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, Authorization, MCP-Protocol-Version, Mcp-Method, Mcp-Name, Mcp-Session-Id",
  "Access-Control-Max-Age": "86400",
};

async function handle(request: Request): Promise<Response> {
  const response = await handleMcp(request);
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(CORS)) headers.set(key, value);
  headers.set("Cache-Control", "no-store");
  return new Response(response.body, { status: response.status, headers });
}

// GET y DELETE eran de las sesiones de versiones anteriores: el SDK contesta 405, como pide la spec.
export { handle as GET, handle as POST, handle as DELETE };

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}
