import { ORIGINS } from "@/lib/games/frame-policy";
import { SITE_URL } from "@/lib/site";
import { STUDIO_ON } from "@/lib/stellar/studio";
import { serveCommunity } from "@/lib/studio/serve";
import { currentRegistry, studioStore } from "@/lib/studio/store";
import { removedGameIds } from "@/lib/takedowns/store";

/**
 * Los archivos de los juegos de la comunidad. Sólo contesta en el origen de
 * juegos, y cada respuesta lleva su CSP con sandbox: ver src/lib/studio/serve.ts.
 */
async function handle(request: Request): Promise<Response> {
  const store = STUDIO_ON ? await studioStore() : null;
  if (!store) return new Response("404 Not Found\n", { status: 404, headers: { "Cache-Control": "no-store" } });
  const dev = process.env.NODE_ENV !== "production";
  const [registry, removed] = await Promise.all([currentRegistry(), removedGameIds()]);
  return serveCommunity(request, { registry, removed, store, origins: ORIGINS, hub: dev ? `http://localhost:${process.env.PORT ?? 3000}` : SITE_URL, dev });
}

export { handle as GET, handle as HEAD };
