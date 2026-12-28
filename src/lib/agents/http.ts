import { MAX_CHECK_BYTES } from "./tools";

/** Lo que mira la ruta /mcp de un pedido antes de leerlo. */

/** Los archivos que revisa `check_game`, más el resto del mensaje. */
export const MAX_BODY_BYTES = MAX_CHECK_BYTES + 100_000;

export const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, Authorization, MCP-Protocol-Version, Mcp-Method, Mcp-Name, Mcp-Session-Id",
  "Access-Control-Max-Age": "86400",
};

/**
 * El protocolo pide rechazar un `Origin` inválido, para que una página no llegue a
 * un servidor de la red local. Este es público, sin cuentas ni cookies: sirve
 * igual a cualquier sitio, y sólo se rechaza lo que no es la dirección de uno.
 */
export function originAllowed(origin: string | null): boolean {
  if (origin === null) return true;
  try {
    const url = new URL(origin);
    return (url.protocol === "https:" || url.protocol === "http:") && url.origin === origin.toLowerCase();
  } catch {
    return false;
  }
}

/** El texto del pedido, o null si pasa del tope. Corta apenas se pasa: el tamaño que anuncia puede mentir. */
export async function readBody(request: Request, limit = MAX_BODY_BYTES): Promise<string | null> {
  if (Number(request.headers.get("content-length") ?? 0) > limit) return null;
  if (!request.body) return "";
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel().catch(() => {});
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
}
