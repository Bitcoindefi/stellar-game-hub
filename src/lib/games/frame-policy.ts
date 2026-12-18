import { isStellarWeb3 } from "./labels";
import { isExternal, type FramePermission, type GameManifest } from "./types";

/**
 * Qué puede hacer el iframe de un juego y de quién se aceptan sus mensajes.
 * Todo sale del manifiesto y del origen del hub: el launcher no decide nada
 * por su cuenta.
 *
 * Tres perfiles:
 *  - "external": un juego que corre desde su propio sitio. Lleva
 *    allow-same-origin, que en un iframe de otro dominio quiere decir "su
 *    propio origen", no el nuestro: conserva su storage y su login, y no puede
 *    leer nada del hub. Puede abrir popups (wallets web, links a su sitio).
 *  - "hosted-opaque": un build alojado servido desde el mismo origen que el hub.
 *    SIN allow-same-origin, porque con el mismo origen que el hub
 *    allow-scripts + allow-same-origin le daría acceso a la sesión del
 *    jugador. Corre con origen opaco ("null") y no puede guardar partidas.
 *  - "hosted-origin": un build alojado servido desde un origen separado del
 *    hub. Ahí allow-same-origin es seguro y le devuelve localStorage e
 *    IndexedDB, que es como guardan casi todos los ports.
 *
 * Permisos del navegador (atributo `allow`): pantalla completa, autoplay y
 * gamepad para todos. Passkeys y portapapeles sólo para juegos de Stellar que
 * conectan una wallet. Sensores y pantalla siempre encendida, sólo si el
 * manifiesto los pide.
 */
export type FrameProfile = "external" | "hosted-opaque" | "hosted-origin";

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

/** El origen de un documento con sandbox sin allow-same-origin. */
export const OPAQUE_ORIGIN = "null";

const SANDBOX: Record<FrameProfile, string> = {
  external:
    "allow-scripts allow-same-origin allow-forms allow-modals allow-pointer-lock allow-popups allow-popups-to-escape-sandbox",
  "hosted-opaque": "allow-scripts allow-pointer-lock",
  "hosted-origin": "allow-scripts allow-same-origin allow-pointer-lock",
};

const BASE_ALLOW = ["autoplay", "fullscreen", "gamepad"];
const WALLET_ALLOW = ["clipboard-write", "publickey-credentials-get", "publickey-credentials-create"];

/** Permisos que un manifiesto puede pedir además de los de base. */
export const FRAME_PERMISSIONS: readonly FramePermission[] = [
  "accelerometer",
  "gyroscope",
  "screen-wake-lock",
  "xr-spatial-tracking",
];

/** Un juego de Stellar que pide (u ofrece) conectar una wallet. */
export function usesStellarWallet(game: GameManifest) {
  return isStellarWeb3(game) && (game.chain?.wallet === "required" || game.chain?.wallet === "optional");
}

/**
 * true si el hub sirve el build: una ruta local, o un juego con `openSource`
 * (licencia de un build alojado) aunque esté en otro origen.
 */
export function isHosted(game: GameManifest) {
  return !isExternal(game) || game.openSource !== undefined;
}

function originOf(url: string): string | null {
  try {
    const origin = new URL(url).origin;
    return origin === OPAQUE_ORIGIN ? null : origin;
  } catch {
    return null;
  }
}

/**
 * El perfil del juego. `hubOrigin` es el origen desde el que se sirve el hub
 * (`location.origin`). Sin saberlo todavía (render del servidor), un build
 * alojado con URL absoluta va al perfil opaco: es el más restrictivo.
 */
export function frameProfile(game: GameManifest, hubOrigin: string | null): FrameProfile {
  if (!isHosted(game)) return "external";
  if (!isExternal(game)) return "hosted-opaque";
  const origin = originOf(game.entry);
  if (!origin || !hubOrigin || origin === hubOrigin) return "hosted-opaque";
  return "hosted-origin";
}

export function framePolicy(game: GameManifest, hubOrigin: string | null): FramePolicy {
  const profile = frameProfile(game, hubOrigin);
  const allow = [...BASE_ALLOW];
  if (usesStellarWallet(game)) allow.push(...WALLET_ALLOW);
  for (const p of FRAME_PERMISSIONS) if (game.permissions?.includes(p)) allow.push(p);

  const messageOrigins: string[] = [];
  if (profile === "hosted-opaque") {
    messageOrigins.push(OPAQUE_ORIGIN);
  } else {
    const origin = originOf(game.entry);
    if (origin) messageOrigins.push(origin);
    for (const extra of game.messageOrigins ?? []) {
      const o = originOf(extra);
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
 *    el SDK manda con "sgh:ready". El puerto lo tiene sólo el documento que
 *    lo creó; si ese documento ya no está, el mensaje no llega a nadie.
 *  - Opaco y sin puerto (un SDK viejo): no se manda nada.
 */
export type InitRoute = { via: "origin"; targetOrigin: string } | { via: "port" } | null;

export function initRoute(messageOrigins: readonly string[], eventOrigin: string, hasPort: boolean): InitRoute {
  if (!messageOrigins.includes(eventOrigin)) return null;
  if (eventOrigin !== OPAQUE_ORIGIN) return { via: "origin", targetOrigin: eventOrigin };
  return hasPort ? { via: "port" } : null;
}

/** Orígenes que el hub embebe en iframes: van al frame-src de la CSP. */
export function frameSources(list: GameManifest[]): string[] {
  const out = new Set<string>();
  for (const g of list) {
    if (g.embeddable === false || !isExternal(g)) continue;
    const origin = originOf(g.entry);
    if (origin) out.add(origin);
    for (const extra of g.messageOrigins ?? []) {
      const o = originOf(extra);
      if (o) out.add(o);
    }
  }
  return [...out].sort();
}
