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
  /** "other-ecosystem": un juego de otra cadena, mostrado como referencia. */
  origin: "original" | "third-party" | "ecosystem" | "other-ecosystem";
  /** De dónde sale: hackathon, puesto, programa. */
  source?: string;
  /** Qué hace el juego con Stellar. */
  stellar?: {
    network: "testnet" | "mainnet" | "sin confirmar";
    wallet: "required" | "optional" | "none";
    features: string[];
  };
  /**
   * Para juegos de otras cadenas (no llevan `stellar`): el hub los muestra
   * como ejemplos de lo que se hace fuera de Stellar, y siempre se abren en su
   * propio sitio.
   */
  web3?: {
    /** Nombre de la cadena o red: "Ronin", "Starknet". */
    chain: string;
    /**
     * Qué hace falta para empezar: "free" se empieza gratis, "paid" jugar
     * cuesta cripto desde el principio, "nft" hay que tener un NFT.
     */
    access: "free" | "paid" | "nft";
    features: string[];
  };
  /**
   * true si el juego habla con el hub por postMessage (public/sdk/hub-sdk.js).
   * Los juegos con SDK tienen ranking: sus puntajes se guardan por jugador.
   */
  sdk: boolean;
  /** Puntaje más alto que el ranking acepta de este juego. Por defecto, mil millones. */
  maxScore?: number;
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
