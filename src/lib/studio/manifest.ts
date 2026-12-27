import type { GameManifest } from "@/lib/games/types";
import { buildBase, communityId, previewBase } from "./ids";
import { textIn, type ListingMedia } from "./listing";
import type { GameVersion } from "./registry";
import { RESERVED_DIR } from "./paths";

const MEDIA_EXT: Record<string, string> = { "image/webp": "webp", "image/png": "png", "image/jpeg": "jpg", "video/mp4": "mp4", "video/webm": "webm" };
/** El nombre lleva la huella: una ficha nueva con otra portada tiene otra dirección. */
export const mediaName = (media: ListingMedia) => `${media.sha256}.${MEDIA_EXT[media.type]}`;

const LICENSE_URLS: Partial<Record<string, string>> = {
  MIT: "https://opensource.org/license/mit",
  "GPL-3.0-or-later": "https://www.gnu.org/licenses/gpl-3.0.html",
  "CC-BY-4.0": "https://creativecommons.org/licenses/by/4.0/",
  "CC-BY-SA-4.0": "https://creativecommons.org/licenses/by-sa/4.0/",
  "CC-BY-NC-4.0": "https://creativecommons.org/licenses/by-nc/4.0/",
  "CC0-1.0": "https://creativecommons.org/publicdomain/zero/1.0/",
};

/**
 * La ficha de un juego de la comunidad, con la forma que ya entiende el resto
 * del hub. `origin`: el origen de juegos, de donde salen las imágenes; sin él
 * (desarrollo), rutas locales. `preview`: la versión en revisión, que se sirve
 * con la clave privada del autor en lugar de la huella.
 */
export function communityManifest(version: GameVersion, { origin, preview = false }: { origin: string | null; preview?: boolean }): GameManifest {
  const { listing } = version;
  const base = preview ? previewBase(listing.slug, version.key) : buildBase(listing.slug, version.build);
  const urlOf = (media: ListingMedia) => `${origin ?? ""}${base}${RESERVED_DIR}/media/${mediaName(media)}`;
  const images = listing.images.map(urlOf);
  return {
    id: communityId(listing.slug),
    title: listing.title,
    ...textIn(listing, "es"),
    genres: listing.genres,
    entry: `${base}${RESERVED_DIR}/frame.html`,
    orientation: listing.orientation,
    touch: listing.touch,
    author: { name: listing.author, ...(listing.authorUrl ? { url: listing.authorUrl } : {}) },
    license: listing.license,
    ...(LICENSE_URLS[listing.license] ? { licenseUrl: LICENSE_URLS[listing.license] } : {}),
    ...(listing.repoUrl ? { repoUrl: listing.repoUrl } : {}),
    origin: "community-build",
    sdk: false,
    achievements: [],
    cover: { from: "#202022", to: "#2c2c2f", glyph: "grid", image: images[0] },
    ...(version.decidedAt ? { releasedAt: version.decidedAt.slice(0, 10) } : {}),
    community: {
      slug: listing.slug,
      author: version.author,
      build: version.build,
      meta: version.meta,
      version: version.version,
      tx: version.tx,
      players: listing.players,
      credits: listing.credits,
      images,
      video: listing.video ? { url: urlOf(listing.video), type: listing.video.type } : null,
      texts: listing.text,
    },
  };
}
