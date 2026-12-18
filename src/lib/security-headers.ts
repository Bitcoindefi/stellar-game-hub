import { games } from "./games/catalog";
import { frameSources, ORIGINS, type OriginConfig } from "./games/frame-policy";
import { passkeyConfig, stellar } from "./stellar/config";

/**
 * Headers de seguridad del hub (los aplica next.config.ts).
 *
 * La CSP va en modo Report-Only: el navegador avisa en la consola qué
 * bloquearía, pero no bloquea nada. Pasa a ser obligatoria cuando esté un
 * tiempo sin avisos que importen. `frame-ancestors 'self'` también va sólo en
 * Report-Only hasta decidir si el hub va a poder ser embebido (por ejemplo,
 * como mini app de Farcaster).
 *
 * No hay COOP ni COEP a propósito: COEP rompería los iframes de juegos de
 * otros sitios. Por eso los juegos alojados tienen que ser builds de un hilo.
 */

export type Header = { key: string; value: string };

export type CspOptions = {
  /** next dev: Turbopack usa eval y un websocket para recargar. */
  dev?: boolean;
  /** Deploy de preview de Vercel: la barra de comentarios carga desde vercel.live. */
  preview?: boolean;
};

/*
 * Funciones del navegador que el hub no usa, ni deja delegar a los juegos.
 * Quedan afuera las que algún juego puede pedir: pantalla completa, autoplay,
 * gamepad, passkeys, portapapeles, sensores, pantalla encendida y pagos (el
 * checkout de un juego con compras puede usar Payment Request).
 *
 * Esta lista se aplica, no es Report-Only. usb=() y hid=() también valen para
 * el hub: si algún día se suma el módulo de Ledger o Trezor del Stellar
 * Wallets Kit (usa WebUSB), hay que cambiarlos a usb=(self) y hid=(self), o
 * el login con wallet de hardware falla sin avisar.
 */
export const PERMISSIONS_POLICY = [
  "camera=()",
  "microphone=()",
  "geolocation=()",
  "display-capture=()",
  "usb=()",
  "serial=()",
  "hid=()",
  "midi=()",
  "browsing-topics=()",
].join(", ");

function origin(url: string | undefined): string | null {
  if (!url) return null;
  try {
    const o = new URL(url).origin;
    return o === "null" ? null : o;
  } catch {
    return null;
  }
}

const COSMOS_WALLET = process.env.NEXT_PUBLIC_COSMOS_WALLET_URL ?? "https://cosmospay.lat/wallet";

/**
 * A dónde habla el hub desde el navegador: la red de Stellar (Horizon, RPC,
 * Friendbot), el relayer de las cuentas con passkey, Mercury (lo usa
 * smart-account-kit para buscar cuentas), CosmosPay y los íconos del
 * Stellar Wallets Kit. Los que vienen de variables de entorno se suman solos.
 */
function connectSources(): string[] {
  const fromConfig = [
    stellar.rpcUrl,
    stellar.horizonUrl,
    stellar.friendbotUrl,
    passkeyConfig.relayerUrl,
    COSMOS_WALLET,
  ].map(origin);
  const fixed = [
    "https://*.stellar.org",
    "https://*.mercurydata.app",
    "https://cosmospay.lat",
    "https://api.cosmospay.lat",
    "https://stellar.creit.tech",
  ];
  return [...new Set([...fixed, ...fromConfig.filter((o): o is string => o !== null)])];
}

function serialize(directives: Record<string, string[]>): string {
  return Object.entries(directives)
    .map(([name, values]) => [name, ...values].join(" "))
    .join("; ");
}

/** CSP de las páginas del hub. `frameOrigins`: los juegos que se abren en iframe. */
export function hubCsp(frameOrigins: string[], opts: CspOptions = {}): string {
  const live = opts.preview ? ["https://vercel.live"] : [];
  return serialize({
    "default-src": ["'self'"],
    // Next mete scripts inline (datos de RSC) sin nonce: un nonce obligaría a
    // renderizar cada página en el momento y perder el prerender.
    "script-src": [
      "'self'",
      "'unsafe-inline'",
      "'wasm-unsafe-eval'",
      ...(opts.dev ? ["'unsafe-eval'"] : []),
      ...live,
    ],
    "style-src": ["'self'", "'unsafe-inline'"],
    // Portadas, avatares de Stellar Passport y miniaturas de Polyfork vienen
    // de muchos dominios, siempre por https.
    "img-src": ["'self'", "data:", "blob:", "https:"],
    "media-src": ["'self'", "data:", "blob:", "https:"],
    "font-src": ["'self'", "data:"],
    "connect-src": ["'self'", ...connectSources(), ...(opts.dev ? ["ws:"] : []), ...live],
    "frame-src": ["'self'", ...frameOrigins, ...[origin(COSMOS_WALLET)].filter((o): o is string => o !== null), ...live],
    "worker-src": ["'self'", "blob:"],
    "manifest-src": ["'self'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'self'"],
  });
}

/**
 * CSP de los builds alojados en `/games/`. Corren dentro del iframe del hub,
 * con sandbox, y no hablan con nadie más. Los motores (Emscripten, Godot,
 * love.js, pygbag) compilan WebAssembly y algunos generan código con eval.
 *
 * `frameAncestors`: quién puede embeber el build. En `/games/` del propio hub
 * es 'self'. En un origen de juegos separado (perfil "hosted-origin") 'self'
 * no sirve, porque el que embebe es el hub: ahí van los orígenes del hub
 * (producción, previews y local en desarrollo).
 */
export function gamesCsp(frameAncestors: string[] = ["'self'"]): string {
  return serialize({
    "default-src": ["'self'"],
    "script-src": ["'self'", "'unsafe-inline'", "'unsafe-eval'", "'wasm-unsafe-eval'", "blob:"],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:"],
    "media-src": ["'self'", "data:", "blob:"],
    "font-src": ["'self'", "data:"],
    "connect-src": ["'self'", "data:", "blob:"],
    "worker-src": ["'self'", "blob:"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'none'"],
    "frame-ancestors": frameAncestors,
  });
}

/** Los hosts de loopback que puede usar el hub en local, con cualquier puerto. */
const LOOPBACK_HUB = ["http://localhost:*", "http://127.0.0.1:*"];

function isLoopbackOrigin(url: string): boolean {
  try {
    const host = new URL(url).hostname;
    return host === "localhost" || host === "127.0.0.1" || host === "[::1]" || host.endsWith(".localhost");
  } catch {
    return false;
  }
}

/**
 * Quién puede embeber los builds de `/games/`. Sin origen de juegos, 'self'
 * (el hub los sirve desde su propio origen). Con origen de juegos, los
 * orígenes conocidos del hub: producción, previews y NEXT_PUBLIC_HUB_ORIGINS
 * (un dominio propio del hub tiene que estar ahí). Si el origen de juegos es
 * local (`juegos.localhost`), también el hub en localhost y 127.0.0.1, para
 * la prueba local del README.
 */
export function gamesFrameAncestors(config: OriginConfig = ORIGINS): string[] {
  if (!config.gamesOrigin) return ["'self'"];
  const out = [...config.hubOrigins];
  if (isLoopbackOrigin(config.gamesOrigin)) for (const o of LOOPBACK_HUB) if (!out.includes(o)) out.push(o);
  return out;
}

/** Lo que va en todas las respuestas. */
export const BASE_HEADERS: Header[] = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: PERMISSIONS_POLICY },
];

/** Reglas para `headers()` de next.config.ts. */
export function securityHeaderRules(opts: CspOptions = {}, config: OriginConfig = ORIGINS) {
  return [
    { source: "/:path*", headers: BASE_HEADERS },
    // Las páginas del hub: todo menos los builds alojados y el SDK.
    {
      source: "/((?!games/|sdk/).*)",
      headers: [{ key: "Content-Security-Policy-Report-Only", value: hubCsp(frameSources(games, config), opts) }],
    },
    // Con un origen de juegos, a los builds los embebe el hub desde otro
    // origen: frame-ancestors lista los del hub en vez de 'self'.
    {
      source: "/games/:path*",
      headers: [
        {
          key: "Content-Security-Policy-Report-Only",
          value: gamesCsp(gamesFrameAncestors(config)),
        },
      ],
    },
  ];
}
