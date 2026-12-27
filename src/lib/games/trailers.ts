import type { Locale } from "@/lib/i18n/config";
import type { GameManifest } from "./types";
import manifest from "./trailers.json";

/**
 * Los tráilers de la tienda: pocos segundos de cada juego, jugados y grabados
 * de verdad por `pnpm trailers` (scripts/record-trailers.ts), que también
 * escribe `trailers.json`. Los archivos están en `public/trailers/<id>/`.
 */
export type Trailer = {
  /** VP9, para casi todos. */
  webm: string;
  /** H.264, para el que no reproduzca webm. */
  mp4: string;
  /** El primer cuadro del video. */
  poster: string;
  seconds: number;
  /** Qué se ve, para quien no lo puede ver. */
  alt: Record<Locale, string>;
  /** La versión larga, con sonido. Sólo algunos la tienen, y nunca arranca sola. */
  sound?: { webm: string; mp4: string; poster: string; seconds: number; alt?: Record<Locale, string> };
};

/** Los archivos de un video para la tienda: puede venir en un solo formato. */
export type TrailerFiles = Omit<Trailer, "webm" | "mp4"> & Partial<Pick<Trailer, "webm" | "mp4">>;

const trailers = manifest as Record<string, Trailer | undefined>;

/** El tráiler de un juego, o null si todavía no tiene. */
export function trailerOf(id: string): Trailer | null {
  return Object.hasOwn(trailers, id) ? (trailers[id] ?? null) : null;
}

/** Lo mismo, contando los juegos de la comunidad: ahí es el video que subió su autor, en un solo formato. */
export function trailerFor(game: GameManifest): TrailerFiles | null {
  const video = game.community?.video;
  if (!video) return trailerOf(game.id);
  return {
    [video.type === "video/webm" ? "webm" : "mp4"]: video.url,
    poster: game.cover.image ?? "",
    seconds: 0,
    alt: { es: game.title, en: game.title },
  };
}
