import { COMMUNITY_ALLOW, COMMUNITY_SANDBOX, type OriginConfig } from "@/lib/games/frame-policy";
import { gamesFrameAncestors } from "@/lib/security-headers";
import { COMMUNITY_PREFIX, communityId } from "./ids";
import { mediaOf, parseListing } from "./listing";
import { isHash, isSlug } from "./listing-slug";
import { mediaName } from "./manifest";
import { MB } from "./limits";
import { headLength, PREFIX_BYTES, readIndex, type PackIndex, type Placed } from "./pack";
import { contentTypeOf, extensionOf, RESERVED_DIR } from "./paths";
import { findEntry, type GameVersion, type Registry } from "./registry";
import { collect, type StudioStore } from "./store";

/**
 * Sirve los archivos de los juegos de la comunidad: `/community/<nombre>/<versión>/<archivo>`.
 * Es código de desconocidos, así que cada respuesta lleva su encierro puesto y
 * no depende de quién la pida:
 *
 *  - Sale sólo del origen de juegos. En el dominio del hub, 404.
 *  - CSP obligatoria (no Report-Only) con `sandbox` sin allow-same-origin: corre
 *    con origen opaco, sin storage, cookies ni passkeys de nadie, también abierto
 *    directo. Sólo puede pedir archivos de su propia carpeta: ni la API del hub,
 *    ni otro sitio, ni los archivos de otro juego.
 *  - El juego va adentro de un marco del hub (`_sgh/frame.html`), que es quien le
 *    impide navegar a otro sitio: su `frame-src` admite una sola carpeta.
 *  - No se abre como página: una visita directa va a la ficha del hub. Si no,
 *    serviría para alojar una página falsa con nuestro nombre en la dirección.
 *
 * `<versión>` es la huella del build publicado, o `p-<clave>` para uno en
 * revisión. Un archivo se busca por su nombre exacto en la lista firmada: no hay
 * carpetas que recorrer ni rutas que resolver.
 */

export type ServeDeps = {
  registry: Registry | null;
  removed: ReadonlySet<string>;
  store: StudioStore;
  origins: OriginConfig;
  /** El origen del hub, adonde va quien abre un juego como página. */
  hub: string;
  /** Sólo en desarrollo se sirven desde el propio hub, si no hay origen de juegos. */
  dev: boolean;
  /** Si alcanza para leer eso de Blob ahora. Ver `readCost`. */
  spend(cost: number): boolean;
};

/**
 * Lo que cuesta una lectura de Blob, para el freno: una, y otra por cada mega. El
 * plan gratuito cuenta las dos cosas, y pasarse apaga Blob treinta días para todo
 * el hub.
 */
export const readCost = (bytes: number) => 1 + Math.floor(bytes / MB);

const PERMISSIONS = [
  "accelerometer", "ambient-light-sensor", "bluetooth", "browsing-topics", "camera", "clipboard-read", "clipboard-write", "display-capture", "fullscreen",
  "geolocation", "gyroscope", "hid", "identity-credentials-get", "idle-detection", "local-fonts", "magnetometer", "microphone", "midi", "payment",
  "publickey-credentials-create", "publickey-credentials-get", "screen-wake-lock", "serial", "storage-access", "usb", "web-share", "window-management", "xr-spatial-tracking",
]
  .map((name) => `${name}=()`)
  .join(", ");

/** Tipos que el navegador abre como documento: no quedan en la CDN, así una baja los corta en un minuto. */
const DOCUMENTS = new Set(["html", "htm", "svg", "xml"]);

const FRAME_HTML = `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Stellar Game Hub</title>
<style>html,body{margin:0;height:100%;background:#000;overflow:hidden}iframe{display:block;border:0;width:100%;height:100%}</style>
</head>
<body><script src="/sdk/community-frame.js"></script></body>
</html>
`;

const policy = (directives: [string, string][]) => directives.map((d) => d.join(" ").trim()).join("; ");

/** La CSP de un juego. `base` es su carpeta, con la barra al final. */
export function gameCsp(origin: string, base: string, ancestors: string[] | null): string {
  const own = `${origin}${base}`;
  return policy([
    ["sandbox", COMMUNITY_SANDBOX],
    ["default-src", "'none'"],
    ["script-src", `${own} ${origin}/sdk/hosted-shim.js 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' blob:`],
    ["style-src", `${own} 'unsafe-inline'`],
    ["img-src", `${own} data: blob:`],
    ["media-src", `${own} data: blob:`],
    ["font-src", `${own} data:`],
    ["connect-src", `${own} data: blob:`],
    ["worker-src", `${own} blob:`],
    ["frame-src", "'none'"],
    ["object-src", "'none'"],
    ["base-uri", own],
    ["form-action", "'none'"],
    ...(ancestors ? [["frame-ancestors", [origin, ...ancestors].join(" ")] as [string, string]] : []),
  ]);
}

/** La CSP del marco: su script, y un solo lugar al que puede ir lo que tiene adentro. */
export function frameCsp(origin: string, base: string, ancestors: string[] | null): string {
  return policy([
    ["default-src", "'none'"],
    ["script-src", `${origin}/sdk/community-frame.js`],
    ["style-src", "'unsafe-inline'"],
    ["frame-src", `${origin}${base}`],
    ["base-uri", "'none'"],
    ["form-action", "'none'"],
    ...(ancestors ? [["frame-ancestors", ancestors.join(" ")] as [string, string]] : []),
  ]);
}

const plain = (status: number, body: string) =>
  new Response(`${body}\n`, {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex", "X-Content-Type-Options": "nosniff" },
  });
const notFound = () => plain(404, "404 Not Found");
/** Blob no contestó, o el freno dice que por ahora no. */
const later = () => {
  const res = plain(503, "503 Service Unavailable");
  res.headers.set("Retry-After", "60");
  return res;
};

type Target = { slug: string; version: string; file: string };

/** Separa la ruta. Algo mal codificado, null. */
export function parseCommunityPath(pathname: string): Target | null {
  if (!pathname.startsWith(COMMUNITY_PREFIX)) return null;
  let parts: string[];
  try {
    parts = pathname.slice(COMMUNITY_PREFIX.length).split("/").map(decodeURIComponent);
  } catch {
    return null;
  }
  const [slug, version, ...file] = parts;
  // Una barra codificada (%2F) adentro de un tramo no arma una ruta nueva.
  if (!isSlug(slug) || !version || file.length === 0 || parts.some((part) => part.includes("/") || part.includes("\\"))) return null;
  return { slug, version, file: file.join("/") };
}

/** Compara sin cortar en la primera diferencia: el tiempo no dice cuántos caracteres se acertaron. */
function sameKey(a: string, b: string): boolean {
  let diff = a.length ^ b.length;
  for (let i = 0; i < b.length; i++) diff |= (a.charCodeAt(i) || 0) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Qué versión se pide, y si es la privada. */
export function pickVersion(registry: Registry, slug: string, version: string): { found: GameVersion; preview: boolean } | null {
  const entry = findEntry(registry, slug);
  if (!entry || entry.retiredAt) return null;
  if (version.startsWith("p-")) {
    const { candidate } = entry;
    return candidate?.state === "review" && sameKey(version.slice(2), candidate.key) ? { found: candidate, preview: true } : null;
  }
  return registry.games && isHash(version) && entry.live?.build === version ? { found: entry.live, preview: false } : null;
}

/* Los índices ya leídos, los últimos veinte: el paquete no cambia nunca, así que no vencen. */
const indexes = new Map<string, PackIndex>();
/** Alcanza para el índice de casi cualquier build de una sola lectura. */
const FIRST_READ = 96 * 1024;

async function indexOf({ store, spend }: ServeDeps, version: GameVersion): Promise<PackIndex | null> {
  const known = indexes.get(version.pack);
  if (known) return known;
  const read = async (length: number) => {
    if (!spend(readCost(length))) return null;
    const stream = await store.range(version.pack, 0, Math.min(length, version.bytes));
    return stream ? collect(stream, length) : null;
  };
  const first = await read(FIRST_READ);
  if (!first) return null;
  const needed = PREFIX_BYTES + headLength(first);
  const head = needed <= first.length ? first : await read(needed);
  if (!head) return null;
  const index = readIndex(head);
  if (indexes.size >= 20) indexes.delete(indexes.keys().next().value!);
  indexes.set(version.pack, index);
  return index;
}

/*
 * Los archivos chicos ya leídos. Los documentos, los pedazos y la vista privada no
 * quedan en la CDN: sin esto, pedir uno mil veces sería leer Blob mil veces.
 */
const small = new Map<string, Uint8Array>();
const SMALL_FILE = MB;
const SMALL_TOTAL = 24 * MB;
let smallBytes = 0;

/** Una parte de un archivo del paquete, o null si no está o no alcanza el freno. */
async function readPart({ store, spend }: ServeDeps, pack: string, placed: Placed, start: number, length: number): Promise<ReadableStream<Uint8Array> | Uint8Array | null> {
  if (placed.size > SMALL_FILE) return spend(readCost(length)) ? store.range(pack, placed.offset + start, length) : null;
  const key = `${pack} ${placed.offset} ${placed.size}`;
  let bytes = small.get(key);
  if (!bytes) {
    if (!spend(readCost(placed.size))) return null;
    const stream = await store.range(pack, placed.offset, placed.size);
    if (!stream) return null;
    bytes = await collect(stream, placed.size);
    // Dos pedidos a la vez pudieron leer lo mismo: se cuenta una sola vez.
    if (!small.has(key)) smallBytes += bytes.length;
  }
  // Al final de la fila: se van primero los que hace más que nadie pide.
  small.delete(key);
  small.set(key, bytes);
  for (const [old, data] of small) {
    if (smallBytes <= SMALL_TOTAL) break;
    small.delete(old);
    smallBytes -= data.length;
  }
  return bytes.subarray(start, start + length);
}

/** Para los tests. */
export const forgetIndexes = () => {
  indexes.clear();
  small.clear();
  smallBytes = 0;
};

/** Un pedido parcial (el audio y el video de Safari lo necesitan). null: todo; false: imposible. */
export function parseRange(header: string | null, size: number): { start: number; end: number } | null | false {
  const match = header && /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!match || (!match[1] && !match[2])) return null;
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  return start > end || start >= size ? false : { start, end };
}

export async function serveCommunity(request: Request, deps: ServeDeps): Promise<Response> {
  const url = new URL(request.url);
  const host = request.headers.get("host") ?? url.host;
  const { gamesOrigin } = deps.origins;
  if (gamesOrigin ? new URL(gamesOrigin).host !== host : !deps.dev) return notFound();
  const origin = gamesOrigin ?? `${url.protocol}//${host}`;

  const target = parseCommunityPath(url.pathname);
  if (!target) return notFound();
  if (!deps.registry) return plain(503, "503 Service Unavailable");
  const { slug, version, file } = target;
  if (deps.removed.has(communityId(slug))) return plain(410, "410 Gone");
  const picked = pickVersion(deps.registry, slug, version);
  if (!picked) return notFound();
  const { found, preview } = picked;

  // Como página, no: ni para mostrar el juego suelto ni para hacerse pasar por otra cosa.
  if (request.headers.get("sec-fetch-dest") === "document") {
    if (preview) return plain(403, "Open this game from its private link in the hub.");
    return new Response(null, { status: 302, headers: { Location: `${deps.hub}/games/${communityId(slug)}`, "Cache-Control": "no-store" } });
  }

  const base = `${COMMUNITY_PREFIX}${slug}/${version}/`;
  // Sin origen de juegos (desarrollo) el marco también es opaco, y un origen opaco no se puede nombrar en frame-ancestors.
  const ancestors = gamesOrigin ? gamesFrameAncestors(deps.origins) : null;
  const common = {
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Permissions-Policy": PERMISSIONS,
    "X-Robots-Tag": "noindex",
    // Con origen opaco, hasta sus propios archivos son de "otro" origen.
    "Access-Control-Allow-Origin": "*",
    "Cross-Origin-Resource-Policy": "cross-origin",
  };

  if (file === `${RESERVED_DIR}/frame.html`) {
    return new Response(request.method === "HEAD" ? null : FRAME_HTML, {
      headers: { ...common, "Content-Type": "text/html; charset=utf-8", "Content-Security-Policy": frameCsp(origin, base, ancestors), "Cache-Control": "no-store" },
    });
  }

  const index = await indexOf(deps, found);
  if (!index) return later();
  const headers = { ...common, "Content-Security-Policy": gameCsp(origin, base, ancestors) };

  // Lo que hace falta para comprobar la firma sin creerle al hub (pnpm verify:game).
  const texts: Record<string, [string, string]> = {
    [`${RESERVED_DIR}/files.txt`]: [index.list, "text/plain; charset=utf-8"],
    [`${RESERVED_DIR}/listing.json`]: [index.meta, "application/json; charset=utf-8"],
  };
  if (Object.hasOwn(texts, file)) {
    const [body, type] = texts[file];
    return new Response(request.method === "HEAD" ? null : body, { headers: { ...headers, "Content-Type": type, "Cache-Control": preview ? "no-store" : "public, max-age=60, s-maxage=300" } });
  }

  const placed = locate(index, file);
  const type = placed && (placed.type ?? contentTypeOf(file));
  if (!placed || !type) return notFound();

  const etag = `"${placed.sha256}"`;
  const document = DOCUMENTS.has(extensionOf(file));
  // `main.js?v=123` es el mismo archivo. Se manda a la dirección sin consulta, que es la que guarda la CDN: si
  // no, cambiando la consulta se podría leer de Blob una y otra vez hasta agotar el plan gratuito.
  if (!document && url.search) return new Response(null, { status: 308, headers: { ...headers, Location: url.pathname, "Cache-Control": "public, max-age=3600" } });
  const cache = preview
    ? "private, max-age=60"
    : document
      ? "no-cache"
      : // La dirección lleva la huella del build, así que nunca cambia. Un mes en la CDN: cada vez que sale de
        // ahí hay que volver a leerlo de Blob, y eso es lo primero que se acaba en el plan gratuito.
        "public, max-age=86400, s-maxage=2592000";
  const shared = {
    ...headers,
    "Content-Type": type,
    "Cache-Control": cache,
    ETag: etag,
    "Accept-Ranges": "bytes",
    // Para vaciar la CDN de un solo juego, si hay que darlo de baja del todo.
    ...(preview || document ? {} : { "Vercel-Cache-Tag": communityId(slug) }),
  };
  if (request.headers.get("if-none-match") === etag) return new Response(null, { status: 304, headers: shared });

  const range = parseRange(request.headers.get("range"), placed.size);
  if (range === false) return new Response(null, { status: 416, headers: { ...shared, "Cache-Control": "no-store", "Content-Range": `bytes */${placed.size}` } });
  const start = range ? range.start : 0;
  const length = range ? range.end - range.start + 1 : placed.size;
  const status = range ? 206 : 200;
  const sized = { ...shared, "Content-Length": String(length), ...(range ? { "Content-Range": `bytes ${range.start}-${range.end}/${placed.size}`, "Cache-Control": "private, max-age=3600" } : {}) };
  if (request.method === "HEAD") return new Response(null, { status, headers: sized });
  const body = await readPart(deps, found.pack, placed, start, length);
  return body ? new Response(body as BodyInit, { status, headers: sized }) : later();
}

/** Un archivo del build por su nombre exacto, o una imagen de la ficha por su huella. */
function locate(index: PackIndex, file: string): (Placed & { type?: string }) | null {
  const media = `${RESERVED_DIR}/media/`;
  if (!file.startsWith(media)) return index.files.find((f) => f.path === file) ?? null;
  let offset = index.mediaOffset;
  for (const item of mediaOf(parseListing(index.meta))) {
    if (mediaName(item) === file.slice(media.length)) return { path: file, sha256: item.sha256, size: item.bytes, offset, type: item.type };
    offset += item.bytes;
  }
  return null;
}

/** Los permisos con los que el marco abre el juego. Los repite public/sdk/community-frame.js, y un test los compara. */
export const FRAME_ATTRIBUTES = { sandbox: COMMUNITY_SANDBOX, allow: COMMUNITY_ALLOW };
