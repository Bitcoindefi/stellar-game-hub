import { SITE_URL } from "../site";
import { COMMUNITY_PREFIX } from "../studio/ids";
import { isStellarWeb3 } from "./labels";
import { isExternal, type FramePermission, type GameManifest } from "./types";

/**
 * Qué puede hacer el iframe de un juego y de quién se aceptan sus mensajes.
 * Todo sale del manifiesto, del origen del hub y de la lista de orígenes de
 * juegos: el launcher no decide nada por su cuenta.
 *
 * Cuatro perfiles:
 *  - "external": un juego que corre desde su propio sitio. Lleva
 *    allow-same-origin, que en un iframe de otro dominio quiere decir "su
 *    propio origen", no el nuestro: conserva su storage y su login, y no puede
 *    leer nada del hub. Puede abrir popups (wallets web, links a su sitio).
 *  - "hosted-opaque": un build servido desde un origen del hub (producción,
 *    alias, preview o local). SIN allow-same-origin, porque con el origen del
 *    hub allow-scripts + allow-same-origin le daría acceso a la sesión del
 *    jugador. Corre con origen opaco ("null") y no puede guardar partidas.
 *    Va a este perfil todo juego, alojado o externo, cuya entrada esté en un
 *    origen del hub, y todo build alojado que no esté en la lista de orígenes
 *    de juegos.
 *  - "hosted-origin": un build alojado servido desde un origen de juegos
 *    declarado (`GAMES_ORIGINS`), separado del hub. Ahí allow-same-origin es
 *    seguro y le devuelve localStorage e IndexedDB, que es como guardan casi
 *    todos los ports.
 *
 *  - "community": un juego que subió su autor (src/lib/studio). El iframe carga
 *    un marco del hub, en el origen de juegos, y adentro va el juego con origen
 *    opaco: no puede leer lo que guardan los demás juegos, ni salir a otro sitio
 *    sin que lo frene la CSP del marco. Nunca habla con el hub por el SDK.
 *
 * Origen de juegos (`NEXT_PUBLIC_GAMES_ORIGIN`): si está, los builds alojados
 * (`entry` en `/games/<id>/...`) se cargan desde ese origen y no desde el
 * hub (ver `playEntry`), y van al perfil "hosted-origin". Sin la variable
 * (desarrollo local) se cargan del hub, con origen opaco.
 *
 * Permisos del navegador (atributo `allow`): pantalla completa, autoplay y
 * gamepad para todos. Portapapeles (sólo escribir, y con un gesto del jugador)
 * para los juegos externos, que lo usan para copiar links. Passkeys sólo para
 * juegos de Stellar que conectan una wallet. Sensores, pantalla siempre
 * encendida y portapapeles en un build alojado, sólo si el manifiesto los pide.
 */
export type FrameProfile = "external" | "hosted-opaque" | "hosted-origin" | "community";

export type FramePolicy = {
  profile: FrameProfile;
  sandbox: string;
  allow: string;
  /**
   * Orígenes de los que se aceptan mensajes del SDK. "null" en el perfil
   * opaco: ahí no hay un origen que fijar y la identidad la da `event.source`.
   */
  messageOrigins: string[];
};

/**
 * Dónde corre el hub y dónde los juegos alojados. Sale de variables de entorno
 * públicas; los tests pasan la suya.
 *  - `hubOrigins`: orígenes conocidos del hub, además del de la página actual.
 *  - `gamesOrigins`: orígenes de juegos separados del hub, los únicos donde un
 *    build alojado puede llevar allow-same-origin. Vacía si no hay origen de
 *    juegos configurado.
 */
export type OriginConfig = {
  hubOrigins: readonly string[];
  gamesOrigins: readonly string[];
  /** El origen desde el que se sirven los builds alojados. Sin él, del hub. */
  gamesOrigin?: string | null;
};

/** Dónde viven los builds alojados, dentro del hub y del origen de juegos. */
export const HOSTED_PREFIX = "/games/";

/** true si el hub sirve esa ruta como build: uno del catálogo o uno de la comunidad. */
const isServed = (entry: string) => entry.startsWith(HOSTED_PREFIX) || entry.startsWith(COMMUNITY_PREFIX);

/** El origen de un documento con sandbox sin allow-same-origin. */
export const OPAQUE_ORIGIN = "null";

/** El atributo sandbox de cada perfil. Los builds alojados llevan el mismo sandbox también como header (ver security-headers.ts). */
export const SANDBOX: Record<FrameProfile, string> = {
  external:
    "allow-scripts allow-same-origin allow-forms allow-modals allow-pointer-lock allow-popups allow-popups-to-escape-sandbox",
  "hosted-opaque": "allow-scripts allow-pointer-lock",
  "hosted-origin": "allow-scripts allow-same-origin allow-pointer-lock",
  // Es el sandbox del marco, que es código del hub. El juego de adentro lleva
  // COMMUNITY_SANDBOX, sin allow-same-origin, en su iframe y como header.
  community: "allow-scripts allow-same-origin allow-pointer-lock",
};

/** El sandbox de un juego de la comunidad. */
export const COMMUNITY_SANDBOX = "allow-scripts allow-pointer-lock";
/** Sus permisos: sin pantalla completa propia (el botón del hub alcanza) ni portapapeles. */
export const COMMUNITY_ALLOW = "autoplay; gamepad";

const BASE_ALLOW = ["autoplay", "fullscreen", "gamepad"];
const EXTERNAL_ALLOW = ["clipboard-write"];
const WALLET_ALLOW = ["clipboard-write", "publickey-credentials-get", "publickey-credentials-create"];

/** Permisos que un manifiesto puede pedir además de los de base. */
export const FRAME_PERMISSIONS: readonly FramePermission[] = [
  "camera",
  "accelerometer",
  "gyroscope",
  "screen-wake-lock",
  "xr-spatial-tracking",
  "clipboard-write",
];

/** Un juego de Stellar que pide (u ofrece) conectar una wallet. */
export function usesStellarWallet(game: GameManifest) {
  return isStellarWeb3(game) && (game.chain?.wallet === "required" || game.chain?.wallet === "optional");
}

/**
 * true si el hub sirve el build: una ruta local, un juego con `openSource`
 * (licencia de un build alojado) aunque esté en otro origen, o una entrada
 * absoluta en un origen de juegos (corre con el perfil "hosted-origin", así
 * que también le tocan los créditos de un build alojado).
 */
export function isHosted(game: GameManifest, config: OriginConfig = ORIGINS) {
  if (!isExternal(game) || game.openSource !== undefined) return true;
  const origin = originOf(game.entry);
  return origin !== null && config.gamesOrigins.includes(origin);
}

/**
 * true si el juego habla con el hub por el SDK: recibe "sgh:init" (el nombre
 * y la dirección pública del jugador) y se le aceptan puntajes y logros. Un
 * juego propio o de otro sitio, si dice `sdk: true`. Un build de terceros que
 * sirve el hub necesita además `hostedSdk: true` en su ficha: compartir esos
 * datos con código ajeno se decide juego por juego, nunca de paso.
 */
export function usesHubSdk(game: GameManifest, config: OriginConfig = ORIGINS) {
  if (!game.sdk || game.origin === "community-build") return false;
  return game.origin === "original" || !isHosted(game, config) || game.hostedSdk === true;
}

/**
 * true si a este juego se le puede repartir una partida diaria: un build que
 * sirve el hub, con el SDK habilitado a mano en su ficha (`sdk` y `hostedSdk`).
 * Un juego de otro sitio, no: ahí el hub no controla qué código la juega. Falta
 * además que tenga contrato de reglas (ver lib/daily/game.ts).
 */
export function canPlayDaily(game: GameManifest, config: OriginConfig = ORIGINS) {
  return game.sdk && game.hostedSdk === true && isHosted(game, config);
}

/**
 * Si se acepta una partida ("sgh:run"). Sólo la del tablero que este mismo
 * launcher repartió: el juego tiene que estar habilitado, haberse abierto en
 * modo diario, haber recibido ya ese tablero, y hablar del mismo día. En una
 * repetición no hay tablero repartido, así que nunca se acepta nada.
 */
export function acceptsRun(
  game: GameManifest,
  dealt: { day: number } | null,
  doc: FrameDocState,
  run: { day: number },
  config: OriginConfig = ORIGINS,
) {
  return canPlayDaily(game, config) && dealt !== null && doc.readyAnswered && dealt.day === run.day;
}

function originOf(url: string): string | null {
  try {
    const origin = new URL(url).origin;
    return origin === OPAQUE_ORIGIN ? null : origin;
  } catch {
    return null;
  }
}

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

function isLoopbackHost(hostname: string) {
  return LOOPBACK_HOSTS.has(hostname) || hostname.endsWith(".localhost");
}

/**
 * El origen de `url` si es https. http sólo en loopback (localhost,
 * 127.0.0.1, *.localhost), para probar en local. Cualquier otra cosa, null.
 */
export function secureOrigin(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.protocol === "https:") return u.origin;
    if (u.protocol === "http:" && isLoopbackHost(u.hostname)) return u.origin;
    return null;
  } catch {
    return null;
  }
}

/** "a.com, https://b.com" -> orígenes https válidos, sin repetir. Acepta hosts sueltos. */
export function parseOriginList(raw: string | undefined): string[] {
  const out: string[] = [];
  for (const part of (raw ?? "").split(/[\s,]+/)) {
    if (!part) continue;
    const o = secureOrigin(/^[a-z]+:\/\//i.test(part) ? part : `https://${part}`);
    if (o && !out.includes(o)) out.push(o);
  }
  return out;
}

/*
 * Los NEXT_PUBLIC_ se escriben enteros para que Next los reemplace en el
 * bundle del cliente. Los NEXT_PUBLIC_VERCEL_* los pone Vercel en cada deploy
 * (la URL del deploy, la de la rama y la de producción), sin esquema.
 */
export type OriginEnv = {
  site?: string;
  hubOrigins?: string;
  vercelUrl?: string;
  vercelBranchUrl?: string;
  vercelProductionUrl?: string;
  gamesOrigins?: string;
  gamesOrigin?: string;
};

/**
 * Arma la configuración de orígenes. Un origen de juegos nunca cuenta como del
 * hub: si fuera así, sus builds perderían allow-same-origin y el hub aceptaría
 * puntajes desde ahí. Pasa en Vercel cuando el alias de juegos es el dominio de
 * producción más corto del proyecto, porque NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL
 * es justamente ese dominio.
 */
export function buildOrigins(env: OriginEnv): OriginConfig {
  const gamesOrigins = parseOriginList([env.gamesOrigins, env.gamesOrigin].join(","));
  const hubOrigins = parseOriginList(
    [env.site, env.hubOrigins, env.vercelUrl, env.vercelBranchUrl, env.vercelProductionUrl].join(","),
  ).filter((o) => !gamesOrigins.includes(o));
  return { hubOrigins, gamesOrigins, gamesOrigin: parseOriginList(env.gamesOrigin)[0] ?? null };
}

export const ORIGINS: OriginConfig = buildOrigins({
  site: SITE_URL,
  hubOrigins: process.env.NEXT_PUBLIC_HUB_ORIGINS,
  vercelUrl: process.env.NEXT_PUBLIC_VERCEL_URL,
  vercelBranchUrl: process.env.NEXT_PUBLIC_VERCEL_BRANCH_URL,
  vercelProductionUrl: process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL,
  gamesOrigins: process.env.NEXT_PUBLIC_GAMES_ORIGINS,
  gamesOrigin: process.env.NEXT_PUBLIC_GAMES_ORIGIN,
});

/**
 * La URL que carga el iframe. Un build alojado (`/games/<id>/...`) se pide al
 * origen de juegos si hay uno; todo lo demás, tal cual dice el manifiesto.
 */
export function playEntry(game: GameManifest, config: OriginConfig = ORIGINS): string {
  if (config.gamesOrigin && isServed(game.entry)) return `${config.gamesOrigin}${game.entry}`;
  return game.entry;
}

/**
 * La URL que carga el reproductor: playEntry y, en todo juego que sirve el
 * hub (`/games/<id>/...`), el idioma de la página como ?lang=es|en. El juego
 * que lo lee lo usa antes que el idioma del navegador: /es/play/pingus
 * arranca en español aunque el navegador esté en inglés. El que no lo lee, lo
 * ignora. Un juego externo se abre con su URL tal cual, salvo que su ficha
 * diga que también lee ?lang= (`takesLang`).
 */
export function playerUrl(game: GameManifest, lang: string, config: OriginConfig = ORIGINS): string {
  const entry = playEntry(game, config);
  if (!isServed(game.entry) && !game.takesLang) return entry;
  const own = /([?&]lang=)[^&#]*/;
  if (own.test(entry)) return entry.replace(own, `$1${encodeURIComponent(lang)}`);
  return `${entry}${entry.includes("?") ? "&" : "?"}lang=${encodeURIComponent(lang)}`;
}

const isAbsolute = (url: string) => /^https?:\/\//.test(url);

/**
 * Si un build alojado guarda sus partidas: true si se carga desde un origen
 * de juegos separado (perfil "hosted-origin"), false si corre con origen
 * opaco (ahí public/sdk/hosted-shim.js le da un storage en memoria y la
 * partida se pierde al recargar). null para un juego que corre desde su
 * propio sitio: el hub no sabe cómo guarda.
 */
export function hostedSaves(game: GameManifest, config: OriginConfig = ORIGINS): boolean | null {
  if (!isServed(game.entry)) return null;
  const origin = originOf(playEntry(game, config));
  return origin !== null && config.gamesOrigins.includes(origin);
}

/**
 * true si `origin` es del hub: el de la página actual, uno conocido o
 * loopback (localhost y 127.0.0.1, con cualquier puerto). Un origen de juegos
 * para probar en local tiene que usar otro nombre, como juegos.localhost.
 */
export function isHubOrigin(origin: string, hubOrigin: string | null, config: OriginConfig = ORIGINS) {
  if (origin === hubOrigin || config.hubOrigins.includes(origin)) return true;
  try {
    const host = new URL(origin).hostname;
    return LOOPBACK_HOSTS.has(host);
  } catch {
    return false;
  }
}

/**
 * El perfil del juego. `hubOrigin` es el origen desde el que se sirve el hub
 * (`location.origin`). Sin saberlo todavía (render del servidor), un build
 * alojado va al perfil opaco: es el más restrictivo.
 */
export function frameProfile(game: GameManifest, hubOrigin: string | null, config: OriginConfig = ORIGINS): FrameProfile {
  const entry = playEntry(game, config);
  if (!isAbsolute(entry)) return "hosted-opaque";
  const origin = originOf(entry);
  // Una entrada en un origen del hub corre como el hub: nunca allow-same-origin.
  if (!origin || isHubOrigin(origin, hubOrigin, config)) return "hosted-opaque";
  // Lo que viene del origen de juegos es un build alojado, declare o no su licencia.
  if (config.gamesOrigins.includes(origin)) return !hubOrigin ? "hosted-opaque" : game.origin === "community-build" ? "community" : "hosted-origin";
  if (!isHosted(game, config)) return "external";
  return "hosted-opaque";
}

export function framePolicy(game: GameManifest, hubOrigin: string | null, config: OriginConfig = ORIGINS): FramePolicy {
  const profile = frameProfile(game, hubOrigin, config);
  // De un juego de la comunidad no se escucha ningún mensaje: el marco no manda ninguno.
  if (game.origin === "community-build") return { profile, sandbox: SANDBOX[profile], allow: COMMUNITY_ALLOW, messageOrigins: [] };
  const allow = [...BASE_ALLOW];
  const add = (list: readonly string[]) => {
    for (const p of list) if (!allow.includes(p)) allow.push(p);
  };
  if (profile === "external") add(EXTERNAL_ALLOW);
  if (usesStellarWallet(game)) add(WALLET_ALLOW);
  add(FRAME_PERMISSIONS.filter((p) => game.permissions?.includes(p) && (p !== "camera" || profile === "external")));

  const messageOrigins: string[] = [];
  if (profile === "hosted-opaque") {
    messageOrigins.push(OPAQUE_ORIGIN);
  } else {
    const origin = originOf(playEntry(game, config));
    if (origin) messageOrigins.push(origin);
    for (const extra of game.messageOrigins ?? []) {
      const o = secureOrigin(extra);
      if (o && !messageOrigins.includes(o)) messageOrigins.push(o);
    }
  }
  return { profile, sandbox: SANDBOX[profile], allow: allow.join("; "), messageOrigins };
}

/**
 * Cómo contestarle "sgh:init" a un juego, que lleva el nombre y la dirección
 * del jugador. Nunca con targetOrigin "*":
 *  - Origen concreto y validado: postMessage con ese origen. Si el iframe ya
 *    navegó a otro sitio, el navegador descarta el mensaje.
 *  - Origen opaco: no hay origen que fijar, así que va por el MessagePort que
 *    manda el documento con "sgh:ready". Ojo: cualquier documento que cargue
 *    en ese iframe también tiene origen "null" (el sandbox es del iframe, no
 *    del documento), y si navega a otra página esa página puede mandar su
 *    propio "sgh:ready" con su propio puerto. Por eso, con origen opaco, el
 *    hub contesta un solo "sgh:ready" por cada vez que asigna el src, y deja
 *    de escuchar si el iframe carga un segundo documento (ver
 *    `frameMessageDecision`). Lo que de verdad impide navegar a otro lado es
 *    el frame-src de la CSP cuando deje de ser Report-Only.
 *  - Opaco y sin puerto (un SDK viejo): no se manda nada.
 */
export type InitRoute = { via: "origin"; targetOrigin: string } | { via: "port" } | null;

export function initRoute(messageOrigins: readonly string[], eventOrigin: string, hasPort: boolean): InitRoute {
  if (!messageOrigins.includes(eventOrigin)) return null;
  if (eventOrigin !== OPAQUE_ORIGIN) return { via: "origin", targetOrigin: eventOrigin };
  return hasPort ? { via: "port" } : null;
}

/**
 * Lo que el hub sabe del documento que hay en el iframe desde la última vez
 * que asignó el src: cuántos `load` hubo y si ya contestó un "sgh:ready".
 * Vuelve a cero cada vez que se asigna el src (al abrir y al reiniciar).
 */
export type FrameDocState = { loads: number; readyAnswered: boolean };

export const freshFrameDoc = (): FrameDocState => ({ loads: 0, readyAnswered: false });

export type FrameMessageInput = {
  /** `event.source` */
  source: unknown;
  /** `iframe.contentWindow` */
  frameWindow: unknown;
  /** `event.origin` */
  origin: string;
  /** `event.ports.length` */
  ports: number;
  /** El tipo del mensaje, ya validado por parseHubMessage. */
  type: string;
  messageOrigins: readonly string[];
  doc: FrameDocState;
  /** `usesHubSdk(game)`: el juego habla con el hub por el SDK (public/sdk/hub-sdk.js). */
  sdk: boolean;
};

export type FrameMessageDecision = { accept: false } | { accept: true; init: InitRoute };

/**
 * Si el hub acepta un mensaje del iframe y, para "sgh:ready", por dónde manda
 * "sgh:init". Reglas:
 *  - El mensaje tiene que venir de la ventana del iframe y de un origen de la
 *    política.
 *  - Sólo un juego habilitado (`usesHubSdk`) habla el protocolo del SDK. A
 *    cualquier otro (un build de terceros alojado sin `hostedSdk`, un sitio
 *    externo sin SDK) no se le contesta
 *    "sgh:ready" con el nombre y la dirección del jugador, ni se le aceptan
 *    puntajes ni logros: sólo "sgh:open".
 *  - Con origen opaco, sólo del primer documento que carga después de asignar
 *    el src: pasado el segundo `load` el iframe navegó a otra página y no se
 *    acepta nada más. Y un solo "sgh:ready" por documento: otro "sgh:ready"
 *    es de un documento nuevo que llegó antes de su `load`.
 * Con un origen concreto no hacen falta esas dos reglas: el origen ya dice
 * quién es, y un juego que pasa de una página a otra vuelve a pedir el init.
 *
 * "sgh:open" (un link del juego, ver public/sdk/hosted-shim.js) no es una
 * señal del SDK y pasa también desde una página posterior del mismo marco
 * (el índice de Rompecabezas abre js/net.html, y de ahí doc/net.html): el
 * hub igual revisa la URL (openableUrl), pide un gesto del jugador y la abre
 * con noopener, así que no le da nada al documento que la pide.
 */
export function frameMessageDecision(input: FrameMessageInput): FrameMessageDecision {
  const { source, frameWindow, origin, ports, type, messageOrigins, doc, sdk } = input;
  if (frameWindow == null || source !== frameWindow) return { accept: false };
  if (!messageOrigins.includes(origin)) return { accept: false };
  if (!sdk && type !== "sgh:open") return { accept: false };
  if (origin === OPAQUE_ORIGIN && type !== "sgh:open") {
    if (doc.loads > 1) return { accept: false };
    if (type === "sgh:ready" && doc.readyAnswered) return { accept: false };
  }
  if (type !== "sgh:ready") return { accept: true, init: null };
  return { accept: true, init: initRoute(messageOrigins, origin, ports > 0) };
}

type InitTarget = { postMessage(message: unknown, targetOrigin: string): void };
type InitPort = { postMessage(message: unknown): void };

/** Manda "sgh:init" por la ruta elegida. Devuelve true si salió. */
export function deliverInit(route: InitRoute, message: { type: string }, frameWindow: InitTarget | null | undefined, ports: readonly InitPort[]) {
  if (route?.via === "origin" && frameWindow) {
    frameWindow.postMessage(message, route.targetOrigin);
    return true;
  }
  if (route?.via === "port" && ports[0]) {
    ports[0].postMessage(message);
    return true;
  }
  return false;
}

/**
 * true si a este juego se le puede prestar la cámara: la pide en su ficha y
 * corre desde su propio sitio. Un build que sirve el hub, nunca: comparte
 * origen con los demás, y el permiso que da el jugador valdría para todos.
 */
export function usesCamera(game: GameManifest, config: OriginConfig = ORIGINS) {
  return game.permissions?.includes("camera") === true && game.origin !== "community-build" && game.embeddable !== false && !isHosted(game, config);
}

/** Los orígenes de esos juegos: los únicos a los que el header Permissions-Policy deja pasar la cámara. */
export function cameraSources(list: GameManifest[], config: OriginConfig = ORIGINS): string[] {
  const origins = list.filter((g) => usesCamera(g, config)).map((g) => secureOrigin(g.entry));
  return [...new Set(origins.filter((o): o is string => o !== null))].sort();
}

/** Orígenes que el hub embebe en iframes: van al frame-src de la CSP. */
export function frameSources(list: GameManifest[], config: OriginConfig = ORIGINS): string[] {
  const out = new Set<string>();
  for (const g of list) {
    const entry = playEntry(g, config);
    if (g.embeddable === false || !isAbsolute(entry)) continue;
    const origin = originOf(entry);
    if (origin) out.add(origin);
    for (const extra of g.messageOrigins ?? []) {
      const o = secureOrigin(extra);
      if (o) out.add(o);
    }
  }
  return [...out].sort();
}
