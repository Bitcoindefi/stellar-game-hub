import type { NextRequest } from "next/server";
import { parseSearch } from "@/lib/models/polyfork";
import { searchModels } from "@/lib/models/search";

/**
 * Busca modelos 3D gratis en Polyfork para la sección de creadores.
 *
 * Pasa por acá y no directo desde el navegador para cumplir las condiciones
 * de Polyfork (ver src/lib/models/search.ts) y para que la CDN guarde cada
 * búsqueda un rato: la misma consulta de mil visitantes llega a Polyfork una
 * sola vez. Nunca se sirven sus archivos: las miniaturas y los GLB se cargan
 * desde polyfork.dev.
 */

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(req: NextRequest) {
  const found = await searchModels(parseSearch(req.nextUrl.searchParams));
  if (!("error" in found)) {
    return Response.json(found, { headers: { "Cache-Control": "public, max-age=60, s-maxage=600, stale-while-revalidate=3600" } });
  }
  if (found.error === "busy") return Response.json({ error: "busy" }, { status: 503, headers: { ...NO_STORE, "Retry-After": found.retryAfter } });
  return Response.json({ error: found.error }, { status: 502, headers: NO_STORE });
}
