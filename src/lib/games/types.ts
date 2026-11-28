/**
 * Manifiesto de un juego. Es todo lo que el launcher necesita saber: dónde
 * está el build web, cómo mostrarlo en la tienda y qué logros puede reportar.
 *
 * El launcher no sabe nada del juego por dentro. Lo abre en un iframe con
 * sandbox y, si el juego usa el SDK del hub (`sdk: true`), escucha sus
 * mensajes de puntaje y logros.
 */
export type CoverGlyph = "dash" | "stack" | "memory" | "grid" | "sword" | "ship" | "cards" | "shield";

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
  /**
   * Ruta local (`/games/<id>/...`) o URL absoluta de otro dominio. Los
   * externos corren con su propio origen (ver GamePlayer).
   */
  entry: string;
  controls: string;
  orientation: "any" | "landscape" | "portrait";
  author: { name: string; url?: string };
  license: string;
  licenseUrl?: string;
  repoUrl?: string;
  websiteUrl?: string;
  origin: "original" | "third-party" | "ecosystem";
  /** De dónde sale: hackathon, puesto, programa. */
  source?: string;
  /** Qué hace el juego con Stellar. */
  stellar?: {
    network: "testnet" | "mainnet" | "sin confirmar";
    wallet: "required" | "optional" | "none";
    features: string[];
  };
  /** true si el juego habla con el hub por postMessage (public/sdk/hub-sdk.js). */
  sdk: boolean;
  achievements: Achievement[];
  cover: { from: string; to: string; glyph: CoverGlyph; image?: string };
  featured?: boolean;
  /**
   * false si el sitio del juego prohíbe iframes (X-Frame-Options / CSP
   * frame-ancestors). El launcher lo abre en una pestaña nueva.
   */
  embeddable?: boolean;
  /** ISO. Si no se conoce, se omite y el juego va al final de "Nuevos". */
  releasedAt?: string;
};

export function isExternal(game: GameManifest) {
  return /^https?:\/\//.test(game.entry);
}
