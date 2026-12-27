import { isSlug } from "./listing-slug";

/**
 * Un juego de la comunidad usa el id "c-<nombre>" en todo el hub: la ficha, el
 * launcher, el progreso y las bajas. El prefijo lo separa del catálogo, así
 * nadie puede registrar en el contrato el id de un juego que ya existe. Un test
 * exige que ningún juego del catálogo empiece así.
 */
export const COMMUNITY_ID_PREFIX = "c-";

export const communityId = (slug: string) => `${COMMUNITY_ID_PREFIX}${slug}`;

/** El nombre de un juego de la comunidad a partir de su id, o null si es otra cosa. */
export function communitySlug(id: string): string | null {
  const slug = id.startsWith(COMMUNITY_ID_PREFIX) ? id.slice(COMMUNITY_ID_PREFIX.length) : null;
  return isSlug(slug) ? slug : null;
}

/** Dónde se sirven los archivos: `/community/<nombre>/<versión>/<archivo>`, sólo en el origen de juegos. */
export const COMMUNITY_PREFIX = "/community/";

/** Los archivos de una versión publicada. La huella del build va en la ruta: lo que se ve es lo que se firmó. */
export const buildBase = (slug: string, build: string) => `${COMMUNITY_PREFIX}${slug}/${build}/`;
/** Los de una versión en revisión: los ve sólo quien tiene la clave del enlace. */
export const previewBase = (slug: string, key: string) => `${COMMUNITY_PREFIX}${slug}/p-${key}/`;
