/**
 * Manifiesto de un juego. Es todo lo que el launcher necesita saber: dónde
 * está el build web, cómo mostrarlo en la tienda y qué logros puede reportar.
 *
 * El launcher no sabe nada del juego por dentro. Lo abre en un iframe con
 * sandbox y, si el juego usa el SDK del hub (`sdk: true`), escucha sus
 * mensajes de puntaje y logros.
 */
export type CoverGlyph = "dash" | "stack" | "memory" | "grid";

export type Achievement = {
  id: string;
  title: string;
  description: string;
};

export type GameManifest = {
  id: string;
  title: string;
  tagline: string;
  description: string;
  genres: string[];
  /** Ruta o URL del build web. Se carga tal cual dentro del iframe. */
  entry: string;
  controls: string;
  orientation: "any" | "landscape" | "portrait";
  author: { name: string; url?: string };
  license: string;
  licenseUrl?: string;
  origin: "original" | "third-party";
  /** true si el juego habla con el hub por postMessage (public/sdk/hub-sdk.js). */
  sdk: boolean;
  achievements: Achievement[];
  cover: { from: string; to: string; glyph: CoverGlyph };
  featured?: boolean;
  releasedAt: string;
};
