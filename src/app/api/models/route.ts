import type { NextRequest } from "next/server";
import { parseSearch, toResults, upstreamUrl } from "@/lib/models/polyfork";
import { SITE_NAME, SITE_URL } from "@/lib/site";

/**
 * Busca modelos 3D gratis en Polyfork para la sección de creadores.
 *
 * Pasa por acá y no directo desde el navegador para cumplir las condiciones
 * de Polyfork (un User-Agent con el nombre del producto, esperar ante un 429)
 * y para que la CDN guarde cada búsqueda un rato: la misma consulta de mil
 * visitantes llega a Polyfork una sola vez. Nunca se sirven sus archivos:
 * las miniaturas y los GLB se cargan desde polyfork.dev.
 */

const USER_AGENT = `${SITE_NAME.replace(/\s+/g, "")}/1.0 (+${SITE_URL}/modelos)`;
const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(req: NextRequest) {
  const search = parseSearch(req.nextUrl.searchParams);

  let res: Response;
  try {
    res = await fetch(upstreamUrl(search), {
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
  } catch {
    return Response.json({ error: "unreachable" }, { status: 502, headers: NO_STORE });
  }

  if (res.status === 429) {
    const after = res.headers.get("retry-after") ?? "";
    const retry = /^\d{1,4}$/.test(after) ? after : "60";
    return Response.json({ error: "busy" }, { status: 503, headers: { ...NO_STORE, "Retry-After": retry } });
  }
  if (!res.ok) return Response.json({ error: "upstream" }, { status: 502, headers: NO_STORE });

  let data: unknown;
  try {
    data = await res.json();
  } catch {
    return Response.json({ error: "upstream" }, { status: 502, headers: NO_STORE });
  }

  return Response.json(toResults(data, search), {
    headers: { "Cache-Control": "public, max-age=60, s-maxage=600, stale-while-revalidate=3600" },
  });
}
