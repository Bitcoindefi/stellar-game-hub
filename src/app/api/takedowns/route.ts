import { connection } from "next/server";
import { removedGameIds } from "@/lib/takedowns/store";

/**
 * GET /api/takedowns -> { ids: [...] }: los juegos dados de baja ahora. Lo
 * usa el navegador para esconderlos de la tienda y la búsqueda sin esperar un
 * deploy (ver src/lib/takedowns/client.ts). No expone motivos ni fechas.
 *
 * La CDN lo guarda un minuto: con el cache de la lista en el servidor, una
 * baja llega a todos en unos dos minutos.
 */
export async function GET() {
  await connection();
  const ids = [...(await removedGameIds())].sort();
  return Response.json(
    { ids },
    { headers: { "Cache-Control": "public, max-age=0, s-maxage=60, stale-while-revalidate=60" } },
  );
}
