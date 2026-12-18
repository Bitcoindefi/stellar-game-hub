/**
 * Manifiesto de un juego. Es todo lo que el launcher necesita saber: dónde
 * está el build web, cómo mostrarlo en la tienda y qué logros puede reportar.
 *
 * El launcher no sabe nada del juego por dentro. Lo abre en un iframe con
 * sandbox y, si el juego usa el SDK del hub (`sdk: true`), escucha sus
 * mensajes de puntaje y logros.
 *
 * Dos secciones, y cada juego va en una sola (ver `section` en labels.ts):
 *  - "juegos": el juego no toca ninguna cadena. Puede usar el SDK del hub para
 *    puntajes y logros: el perfil y los rankings son una capa del hub, no del
 *    juego.
 *  - "web3": el juego mismo toca una cadena (conecta una wallet, usa tokens o
 *    NFTs, cobra en cripto, verifica pruebas on-chain o guarda estado
 *    on-chain). Lo marca el campo `chain`.
 */
export type CoverGlyph = "dash" | "stack" | "memory" | "grid" | "sword" | "ship" | "cards" | "shield";

export type Achievement = {
  id: string;
  title: string;
  description: string;
};

/**
 * Quién hizo el juego, nada más:
 *  - "original": lo hizo el equipo del hub.
 *  - "port": un juego open source que portamos a web nosotros.
 *  - "third-party": de otro estudio o autor, que corre desde su propio sitio.
 *  - "community": lo mandó su creador al hub.
 */
export type GameOrigin = "original" | "port" | "third-party" | "community";

export type ChainNetwork = "testnet" | "mainnet" | "sin confirmar";

/** Qué pone en juego en la cadena. */
export type ChainAsset = "nft" | "token" | "pagos-cripto" | "prueba-zk" | "estado-onchain";

/** Lo que el juego hace con una blockchain. Si existe, el juego es Web3. */
export type ChainInfo = {
  /** "Stellar" o el nombre de otra cadena: "Ronin", "Starknet". */
  name: string;
  network: ChainNetwork;
  /** Si hace falta conectar una wallet para jugar. */
  wallet: "required" | "optional" | "none";
  /** Si se gasta cripto: nunca, de forma opcional o para poder jugar. */
  spend: "none" | "optional" | "required";
  assets: ChainAsset[];
  /** true si sus activos se pueden vender o intercambiar fuera del juego. */
  tradable: boolean;
  /** Qué hace on-chain, en palabras del catálogo. */
  features: string[];
  /** Países (ISO 3166-1 alfa-2) donde no se ofrece. */
  blockedRegions?: string[];
};

/**
 * Licencia de un build que sirve el propio hub (`public/games/<id>/`): los
 * juegos open source que ya son web y los que portamos nosotros. Todo build
 * local lo lleva, sea port o no.
 */
export type OpenSourceInfo = {
  /** Titular de los derechos, como lo dice su LICENSE o su COPYING. */
  holder: string;
  /** Repositorio o sitio del proyecto original. */
  upstreamUrl: string;
  /**
   * Commit exacto del original del que sale el build (40 caracteres hex).
   * Obligatorio salvo para los juegos propios (`origin: "original"`), cuyo
   * código vive en este repo.
   */
  commit?: string;
  /** Licencia del código, como identificador SPDX: "GPL-3.0-or-later", "MPL-2.0", "MIT". */
  codeLicense: string;
  /** Una aclaración corta si la licencia del build no es la obvia (por ejemplo, un archivo GPLv3 en un proyecto GPLv2). */
  codeLicenseNote?: string;
  /**
   * El texto completo de la licencia: el archivo que se copia junto al build
   * (`/games/<id>/LICENSE.txt`) o un link https al del original en ese commit.
   */
  licenseTextUrl: string;
  /** Licencia de gráficos, sonido y música. */
  assetsLicense: string;
  /** Texto completo de la licencia de los assets, si es otra que la del código. */
  assetsLicenseUrl?: string;
  /**
   * Scripts, parches y UPSTREAM.txt con los que armamos el build: la copia
   * que sirve el hub junto al build (`/games/<id>/...`) o `ports/<id>/` fijo
   * en un commit del repo del hub. Obligatorio si la licencia pide ofrecer el
   * código: junto con `sourceUrl` es lo que permite rehacerlo.
   */
  buildScriptsUrl?: string;
  /**
   * Los mismos archivos en el repo del hub, fijos en un commit (segundo link
   * de "Cómo lo armamos"). Si ese commit se pierde al mergear, el primero
   * sigue andando porque lo sirve el hub.
   */
  buildScriptsRepoUrl?: string;
  /**
   * El código fuente exacto del build que sirve el hub. Obligatorio si la
   * licencia del código pide ofrecerlo: GPL, AGPL, LGPL o MPL (ver
   * `requiresSourceOffer` en labels.ts).
   */
  sourceUrl?: string;
  /** true si el build web lo hicimos nosotros a partir del original (`origin: "port"`). */
  port?: boolean;
};

/**
 * Permisos del navegador que un juego puede pedir además de los de base
 * (pantalla completa, autoplay y gamepad). Ver frame-policy.ts.
 */
export type FramePermission = "accelerometer" | "gyroscope" | "screen-wake-lock" | "xr-spatial-tracking" | "clipboard-write";

/**
 * Compras con dinero real fuera de la cadena (tarjeta, MercadoPago): monedas,
 * objetos o premios al azar que se pagan con plata de verdad.
 */
export type RealMoneyInfo = {
  purchases: true;
  /** true si algo que se paga da un premio al azar (cajas, ruletas, sobres). */
  randomRewards: boolean;
};

export type GameManifest = {
  id: string;
  title: string;
  tagline: string;
  description: string;
  genres: string[];
  /**
   * Ruta local (`/games/<id>/...`) o URL absoluta de otro dominio. Los
   * externos corren con su propio origen (ver frame-policy.ts). Un build
   * alojado apunta a un archivo (`/games/<id>/index.html`), nunca a una
   * carpeta: `/games/<id>/` redirige a `/games/<id>` y el proxy de idioma lo
   * manda a una página del hub.
   */
  entry: string;
  controls: string;
  orientation: "any" | "landscape" | "portrait";
  /**
   * Si se puede jugar con pantalla táctil: "yes" del todo, "partial" si anda
   * pero algunas partes piden mouse o teclado, "no" si no se puede. Sin el
   * campo, la ficha no dice nada.
   */
  touch?: "yes" | "partial" | "no";
  author: { name: string; url?: string };
  license: string;
  licenseUrl?: string;
  repoUrl?: string;
  websiteUrl?: string;
  origin: GameOrigin;
  /** De dónde sale: hackathon, puesto, programa. */
  source?: string;
  /** Qué hace el juego con una cadena. Sin este campo, el juego va en "Juegos". */
  chain?: ChainInfo;
  /** Licencia y código de un build alojado en el hub. Obligatorio para todo build local. */
  openSource?: OpenSourceInfo;
  /** Si vende algo con dinero real fuera de la cadena. */
  realMoney?: RealMoneyInfo;
  /**
   * true si el juego habla con el hub por postMessage (public/sdk/hub-sdk.js).
   * Los juegos con SDK tienen ranking: sus puntajes se guardan por jugador.
   */
  sdk: boolean;
  /**
   * Otros orígenes de los que se aceptan mensajes del SDK, si el juego navega
   * dentro del iframe a otro dominio (por ejemplo, de dominio.com a
   * www.dominio.com). Sólo orígenes https, sin ruta. También entran en el
   * frame-src de la CSP.
   */
  messageOrigins?: string[];
  /** Permisos extra del navegador que el juego necesita: sensores, pantalla encendida. */
  permissions?: FramePermission[];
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
