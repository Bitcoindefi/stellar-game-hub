import { connection } from "next/server";
import { CORS, MAX_BODY_BYTES, originAllowed, readBody } from "@/lib/agents/http";
import { handleMcp } from "@/lib/agents/protocol";
import { mcpServer } from "@/lib/agents/server";
import { SITE_URL } from "@/lib/site";

/**
 * El servidor MCP del hub: https://stellargame.vercel.app/mcp. Es público y de sólo
 * lectura. Qué ofrece está en src/lib/agents/tools.ts, y cómo se conecta, en /crear.
 */

const HEADERS = { ...CORS, "Cache-Control": "no-store" };
/**
 * Las respuestas vacías van sin `no-store`: hay antivirus de Windows que, con ese
 * encabezado, las reescriben y no las cierran, y el cliente se queda esperando.
 */
const EMPTY = CORS;

const refuse = (status: number, message: string, headers: Record<string, string> = {}) =>
  Response.json({ jsonrpc: "2.0", id: null, error: { code: -32600, message } }, { status, headers: { ...HEADERS, ...headers } });

export async function POST(request: Request) {
  if (!originAllowed(request.headers.get("origin"))) return refuse(403, "Invalid Origin header");
  const body = await readBody(request);
  if (body === null) return refuse(413, `The request is over ${MAX_BODY_BYTES} bytes. In check_game, send only the text files, and the size of the others.`);
  const reply = await handleMcp(mcpServer, request.headers, body);
  return reply.body === null ? new Response(null, { status: reply.status, headers: EMPTY }) : Response.json(reply.body, { status: reply.status, headers: HEADERS });
}

/** No hay avisos del servidor que escuchar. A quien la abre en el navegador le dice qué es. */
export async function GET() {
  await connection();
  return new Response(`This is the MCP server of Stellar Game Hub. Connect an agent to this address: ${SITE_URL}/en/crear\n`, {
    status: 405,
    headers: { ...HEADERS, Allow: "POST, OPTIONS", "Content-Type": "text/plain; charset=utf-8" },
  });
}

export async function DELETE() {
  await connection();
  return refuse(405, "There are no sessions to close", { Allow: "POST, OPTIONS" });
}

export async function OPTIONS() {
  await connection();
  return new Response(null, { status: 204, headers: CORS });
}
