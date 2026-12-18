import { LOCALES } from "../i18n/config";

/**
 * Bajas de juegos sin redeploy: una lista de ids que el hub deja de servir.
 *
 * La lista vive en un JSON privado de Vercel Blob (ver store.ts) y se lee en
 * cada pedido, con un cache corto. Un id en la lista:
 *  - corta su ficha y su launcher (`/<idioma>/games/<id>`, `/<idioma>/play/<id>`)
 *    y su build alojado (`/games/<id>/...`) con un 410, en el origen del hub y
 *    en el origen de juegos (ver src/proxy.ts);
 *  - lo saca del sitemap, de la búsqueda y de las filas de la tienda.
 *
 * Cada entrada lleva la fecha en que se sacó y, si hace falta, el motivo o el
 * número del aviso. Ese es el registro fechado de bajas.
 *
 * Acá sólo hay lógica pura: leer, validar y cambiar la lista, y saber a qué
 * juego apunta una ruta.
 */

export const DENYLIST_PATH = "takedowns/v1/denylist.json";

export type TakedownEntry = {
  id: string;
  /** ISO: cuándo se sacó. */
  removedAt: string;
  /** Motivo o número del aviso. Nunca datos personales de quien lo mandó. */
  reason?: string;
};

export type Denylist = {
  version: 1;
  /** ISO: la última vez que alguien cambió la lista. */
  updatedAt: string | null;
  entries: TakedownEntry[];
};

export const EMPTY_DENYLIST: Denylist = { version: 1, updatedAt: null, entries: [] };

/** Un id de juego: letras, números, guiones, puntos y guiones bajos, sin barras. */
const ID_RE = /^[a-z0-9_][a-z0-9._-]{0,79}$/i;
const MAX_REASON = 200;

export function isValidGameId(id: unknown): id is string {
  return typeof id === "string" && ID_RE.test(id) && !id.includes("..");
}

function cleanReason(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const text = value.replace(/\s+/g, " ").trim().slice(0, MAX_REASON);
  return text || undefined;
}

function isoOr(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const time = Date.parse(value);
  return Number.isNaN(time) ? fallback : new Date(time).toISOString();
}

/**
 * Lee la lista tal como está guardada. Es tolerante: una entrada rota se
 * descarta en vez de invalidar todo, y un id repetido cuenta una sola vez (la
 * primera). Algo que ni siquiera es un objeto da la lista vacía.
 */
export function parseDenylist(raw: unknown): Denylist {
  if (!raw || typeof raw !== "object") return EMPTY_DENYLIST;
  const data = raw as { updatedAt?: unknown; entries?: unknown };
  const seen = new Set<string>();
  const entries: TakedownEntry[] = [];
  for (const item of Array.isArray(data.entries) ? data.entries : []) {
    if (!item || typeof item !== "object") continue;
    const { id, removedAt, reason } = item as Record<string, unknown>;
    if (!isValidGameId(id) || seen.has(id)) continue;
    seen.add(id);
    const clean = cleanReason(reason);
    entries.push({ id, removedAt: isoOr(removedAt, new Date(0).toISOString()), ...(clean ? { reason: clean } : {}) });
  }
  return { version: 1, updatedAt: data.updatedAt == null ? null : isoOr(data.updatedAt, new Date(0).toISOString()), entries };
}

export function removedIds(list: Denylist): Set<string> {
  return new Set(list.entries.map((e) => e.id));
}

export type DenylistChange = { list: Denylist; changed: boolean };

/** Suma una baja. Si el id ya estaba, la lista queda igual (y su fecha original). */
export function addTakedown(list: Denylist, id: string, opts: { reason?: string; now?: Date } = {}): DenylistChange {
  if (!isValidGameId(id)) throw new Error(`id inválido: ${JSON.stringify(id)}`);
  if (list.entries.some((e) => e.id === id)) return { list, changed: false };
  const now = (opts.now ?? new Date()).toISOString();
  const reason = cleanReason(opts.reason);
  const entry: TakedownEntry = { id, removedAt: now, ...(reason ? { reason } : {}) };
  return { list: { version: 1, updatedAt: now, entries: [...list.entries, entry] }, changed: true };
}

/** Levanta una baja: el juego vuelve a servirse. */
export function liftTakedown(list: Denylist, id: string, opts: { now?: Date } = {}): DenylistChange {
  if (!list.entries.some((e) => e.id === id)) return { list, changed: false };
  const now = (opts.now ?? new Date()).toISOString();
  return { list: { version: 1, updatedAt: now, entries: list.entries.filter((e) => e.id !== id) }, changed: true };
}

/** "a, b c" -> ["a", "b", "c"], sólo ids válidos y sin repetir. */
export function parseIdList(raw: string | undefined | null): string[] {
  const out: string[] = [];
  for (const part of (raw ?? "").split(/[\s,]+/)) if (isValidGameId(part) && !out.includes(part)) out.push(part);
  return out;
}

/** Lo que devuelve /api/takedowns: `{ ids: [...] }`. Cualquier otra cosa, ninguna baja. */
export function parseRemovedResponse(raw: unknown): Set<string> {
  const ids = raw && typeof raw === "object" ? (raw as { ids?: unknown }).ids : undefined;
  return new Set(Array.isArray(ids) ? ids.filter(isValidGameId) : []);
}

function decode(segment: string): string | null {
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}

const PAGE_RE = new RegExp(`^/(?:${LOCALES.join("|")})/(?:games|play)/([^/]+)(?:/|$)`);
const BUILD_RE = /^\/games\/([^/]+)(?:\/|$)/;

/**
 * El id del juego al que apunta una ruta, si es una de las que corta una
 * baja: la ficha, el launcher o cualquier archivo de su build alojado. Otra
 * ruta, null.
 */
export function gameIdFromPath(pathname: string): string | null {
  const match = PAGE_RE.exec(pathname) ?? BUILD_RE.exec(pathname);
  if (!match) return null;
  const id = decode(match[1]);
  return isValidGameId(id) ? id : null;
}

/** true si la ruta es un archivo de un build alojado (`/games/<id>/algo.ext`). */
export function isHostedBuildFile(pathname: string): boolean {
  return BUILD_RE.test(pathname) && /\.\w+$/.test(pathname);
}

/**
 * Qué se sirve en el origen de juegos: sólo los builds y el SDK. Cualquier
 * otra ruta (la tienda, el perfil, la API) va al hub. Si una página del hub
 * se sirviera ahí, compartiría origen con los juegos (que llevan
 * allow-same-origin) y un juego podría leer la sesión que el jugador abriera
 * en ese origen.
 */
export function servedOnGamesOrigin(pathname: string): boolean {
  return pathname.startsWith("/games/") || pathname.startsWith("/sdk/");
}
