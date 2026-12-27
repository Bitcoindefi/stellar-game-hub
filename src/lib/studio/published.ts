import { STUDIO_ON } from "@/lib/stellar/studio";
import { findEntry } from "./registry";
import { currentRegistry } from "./store";

/** Para el proxy: si hay un juego publicado con ese nombre. Las bajas las mira él, que responde 410. */
export async function isPublished(slug: string): Promise<boolean> {
  if (!STUDIO_ON) return false;
  const registry = await currentRegistry();
  const entry = registry?.games ? findEntry(registry, slug) : undefined;
  return Boolean(entry?.live && !entry.retiredAt);
}
