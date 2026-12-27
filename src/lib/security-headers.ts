import { CSP_REPORT_GROUP, CSP_REPORT_PATH } from "./csp-report";
import { games } from "./games/catalog";
import { cameraSources, frameSources, ORIGINS, SANDBOX, type OriginConfig } from "./games/frame-policy";
import { escapeRegex } from "./routing";
import { passkeyConfig, stellar } from "./stellar/config";

/**
 * Headers de seguridad del hub (los aplica next.config.ts).
 *
 * La CSP va en modo Report-Only: el navegador avisa en la consola qué
 * bloquearía, pero no bloquea nada, y manda el aviso a /api/csp-report, que
 * sólo cuenta directiva y host (ver csp-report.ts). Pasa a ser obligatoria
 * cuando esté un tiempo sin avisos que importen. `frame-ancestors 'self'` también va sólo en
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
 *
 * La cámara pasa sólo a los juegos de otro sitio que la piden en su ficha
 * (`cameraSources`). `self` va porque el navegador no deja delegar un permiso
 * que la página no tiene; el hub no la usa, y ningún otro marco la recibe
 * porque su atributo `allow` no la nombra. Los builds alojados (`/games/`) y el
 * SDK llevan `NO_CAMERA`: abiertos directo, tampoco la pueden pedir.
 */
export function permissionsPolicy(cameraOrigins: readonly string[]): string {
  return [
    `camera=(${cameraOrigins.length > 0 ? ["self", ...cameraOrigins.map((o) => `"${o}"`)].join(" ") : ""})`,
    "microphone=()",
    "geolocation=()",
    "display-capture=()",
    "usb=()",
    "serial=()",
    "hid=()",
    "midi=()",
    "browsing-topics=()",
  ].join(", ");
}

export const PERMISSIONS_POLICY = permissionsPolicy(cameraSources(games));
export const NO_CAMERA = permissionsPolicy([]);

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
    // Al mandar una versión nueva, la ficha vuelve a leer sus propias imágenes.
    ORIGINS.gamesOrigin ?? undefined,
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
    // Los avisos, al mismo origen: report-uri para Safari y Firefox, report-to
    // (con Reporting-Endpoints) para Chrome y Edge.
    "report-uri": [CSP_REPORT_PATH],
    "report-to": [CSP_REPORT_GROUP],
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

/**
 * El sandbox obligatorio de los builds alojados, como header
 * `Content-Security-Policy: sandbox ...` (no Report-Only: ahí el navegador
 * ignora `sandbox`). Es el mismo sandbox que les pone el iframe del launcher,
 * así que adentro del reproductor no cambia nada. Lo que cambia es abrir
 * `/games/<id>/index.html` directo, como página: sin el header, el código del
 * juego correría con el origen del hub y podría leer la sesión del jugador
 * (localStorage), llamar a la API o usar la passkey del hub. Con el header
 * corre con origen opaco, igual que en el iframe.
 *
 * En el origen de juegos (un alias de este deploy) va con allow-same-origin:
 * ahí el origen es el de los juegos y les devuelve el storage.
 *
 * Esta CSP sólo lleva `sandbox`: frame-ancestors y el resto siguen en
 * Report-Only.
 */
export function gamesSandboxRules(config: OriginConfig = ORIGINS) {
  const header = (profile: "hosted-opaque" | "hosted-origin") => [
    { key: "Content-Security-Policy", value: `sandbox ${SANDBOX[profile]}` },
  ];
  let host: string | null = null;
  try {
    host = config.gamesOrigin ? new URL(config.gamesOrigin).hostname : null;
  } catch {
    host = null;
  }
  if (!host) return [{ source: "/games/:path*", headers: header("hosted-opaque") }];
  const onGamesHost = [{ type: "host" as const, value: escapeRegex(host) }];
  return [
    { source: "/games/:path*", missing: onGamesHost, headers: header("hosted-opaque") },
    { source: "/games/:path*", has: onGamesHost, headers: header("hosted-origin") },
  ];
}

/** Lo que va en todas las respuestas, menos en los archivos de la comunidad: esos traen los suyos, más estrictos (ver src/lib/studio/serve.ts), y Next no los reemplaza, los suma. */
export const BASE_HEADERS: Header[] = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
];

/** Reglas para `headers()` de next.config.ts. */
export function securityHeaderRules(opts: CspOptions = {}, config: OriginConfig = ORIGINS) {
  return [
    { source: "/((?!community/).*)", headers: BASE_HEADERS },
    // Las páginas del hub: todo menos los builds y el SDK. Los juegos de la
    // comunidad llevan su propia CSP, obligatoria (ver src/lib/studio/serve.ts).
    {
      source: "/((?!games/|community/|sdk/).*)",
      headers: [
        { key: "Permissions-Policy", value: PERMISSIONS_POLICY },
        { key: "Content-Security-Policy-Report-Only", value: hubCsp(frameSources(games, config), opts) },
        { key: "Reporting-Endpoints", value: `${CSP_REPORT_GROUP}="${CSP_REPORT_PATH}"` },
      ],
    },
    // Con un origen de juegos, a los builds los embebe el hub desde otro
    // origen: frame-ancestors lista los del hub en vez de 'self'.
    {
      source: "/games/:path*",
      headers: [
        { key: "Permissions-Policy", value: NO_CAMERA },
        {
          key: "Content-Security-Policy-Report-Only",
          value: gamesCsp(gamesFrameAncestors(config)),
        },
      ],
    },
    { source: "/sdk/:path*", headers: [{ key: "Permissions-Policy", value: NO_CAMERA }] },
  ];
}
