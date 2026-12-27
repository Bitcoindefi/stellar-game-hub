import { cacheLife } from "next/cache";
import { ORIGINS } from "@/lib/games/frame-policy";
import type { GameManifest } from "@/lib/games/types";
import { FAKE_STUDIO, STUDIO_ON } from "@/lib/stellar/studio";
import { removedGameIds } from "@/lib/takedowns/store";
import { communityId } from "./ids";
import { communityManifest } from "./manifest";
import { published } from "./registry";
import { currentRegistry } from "./store";

/**
 * Los juegos de la comunidad que ve todo el mundo: los que aprobó el dueño del
 * hub, menos los retirados por su autor y los dados de baja. Nada que esté en
 * revisión sale de acá.
 *
 * Son datos que cambian sin un deploy, así que las páginas que los muestran se
 * rehacen solas cada unos minutos. Una falla de Blob da una lista vacía, no un
 * error.
 */
function short() {
  // En desarrollo, enseguida: el que está probando la revisión no espera.
  cacheLife(FAKE_STUDIO ? { stale: 0, revalidate: 1, expire: 600 } : { stale: 60, revalidate: 300, expire: 86_400 });
}

async function readPublished(): Promise<GameManifest[]> {
  if (!STUDIO_ON) return [];
  const [registry, removed] = await Promise.all([currentRegistry(), removedGameIds()]);
  if (!registry) return [];
  return published(registry)
    .filter((e) => !removed.has(communityId(e.slug)))
    .map((e) => communityManifest(e.live!, { origin: ORIGINS.gamesOrigin ?? null }));
}

/** Los publicados, del más nuevo al más viejo. [] si la función está apagada. */
export async function communityGames(): Promise<GameManifest[]> {
  "use cache";
  short();
  return readPublished();
}

export async function communityGame(slug: string): Promise<GameManifest | null> {
  "use cache";
  short();
  return (await readPublished()).find((g) => g.community?.slug === slug) ?? null;
}
