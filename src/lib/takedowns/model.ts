import { LOCALES } from "../i18n/config";
import { COMMUNITY_PREFIX } from "../studio/ids";

/**
 * Bajas de juegos sin redeploy: una lista de ids que el hub deja de servir.
 *
 * La lista vive en un JSON privado de Vercel Blob (ver store.ts) y se lee en
 * cada pedido, con un cache corto. Un id con una baja activa:
 *  - corta su ficha y su launcher (`/<idioma>/games/<id>`, `/<idioma>/play/<id>`)
 *    y la entrada y los binarios de su build alojado (`/games/<id>/...`) con
 *    un 410, en el origen del hub y en el origen de juegos (ver src/proxy.ts);
 *  - lo saca del sitemap, de la búsqueda y de las filas de la tienda.
 *
 * El archivo es además el registro fechado de avisos y bajas, y sólo crece:
 *  - cada baja queda con su fecha y su motivo; levantarla no la borra, le
 *    anota `liftedAt` y el motivo. Una baja está activa mientras no tenga
 *    `liftedAt`;
 *  - los avisos que no terminan en una baja van en `notices`, con su fecha.
 * /api/takedowns publica sólo los ids activos, nunca motivos ni fechas.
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
  /** ISO: cuándo se levantó la baja. Sin esto, la baja sigue activa. */
  liftedAt?: string;
  /** Por qué se levantó (otro aviso, un error, una contranotificación). */
  liftReason?: string;
};

/** Un aviso anotado sin baja: se corrigieron los créditos, se rechazó, etc. */
export type NoticeEntry = {
  /** ISO: cuándo se anotó. */
  at: string;
  /** El juego del aviso, o null si no apunta a uno. */
  gameId: string | null;
  /** Número del aviso y qué se hizo. Nunca datos personales. */
  note: string;
};

export type Denylist = {
  version: 1;
  /** ISO: la última vez que alguien cambió el archivo. */
  updatedAt: string | null;
  entries: TakedownEntry[];
  notices: NoticeEntry[];
};

export const EMPTY_DENYLIST: Denylist = { version: 1, updatedAt: null, entries: [], notices: [] };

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

function isoOrUndefined(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const time = Date.parse(value);
  return Number.isNaN(time) ? undefined : new Date(time).toISOString();
}

const EPOCH = new Date(0).toISOString();

/** true si la baja sigue activa (no se levantó). */
export const isActive = (entry: TakedownEntry) => entry.liftedAt === undefined;

/**
 * Lee la lista tal como está guardada. Es tolerante: una entrada rota se
 * descarta en vez de invalidar todo. Un id puede tener varias bajas en su
 * historia (sacado, vuelto a publicar, sacado otra vez), pero una sola activa:
 * si hay dos activas, cuenta la primera. Algo que ni siquiera es un objeto da
 * la lista vacía.
 */
export function parseDenylist(raw: unknown): Denylist {
  if (!raw || typeof raw !== "object") return EMPTY_DENYLIST;
  const data = raw as { updatedAt?: unknown; entries?: unknown; notices?: unknown };
  const active = new Set<string>();
  const entries: TakedownEntry[] = [];
  for (const item of records(data.entries)) {
    const entry = parseEntry(item);
    if (!entry) continue;
    if (isActive(entry)) {
      if (active.has(entry.id)) continue;
      active.add(entry.id);
    }
    entries.push(entry);
  }
  const notices = records(data.notices)
    .map(parseNotice)
    .filter((n): n is NoticeEntry => n !== null);
  return { version: 1, updatedAt: data.updatedAt == null ? null : isoOr(data.updatedAt, EPOCH), entries, notices };
}

/** Los elementos de un array que son objetos. */
function records(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value) ? value.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object") : [];
}

function parseEntry(item: Record<string, unknown>): TakedownEntry | null {
  const { id, removedAt, reason, liftedAt, liftReason } = item;
  if (!isValidGameId(id)) return null;
  const lifted = isoOrUndefined(liftedAt);
  const clean = cleanReason(reason);
  const cleanLift = lifted ? cleanReason(liftReason) : undefined;
  return {
    id,
    removedAt: isoOr(removedAt, EPOCH),
    ...(clean ? { reason: clean } : {}),
    ...(lifted ? { liftedAt: lifted } : {}),
    ...(cleanLift ? { liftReason: cleanLift } : {}),
  };
}

function parseNotice(item: Record<string, unknown>): NoticeEntry | null {
  const text = cleanReason(item.note);
  if (!text) return null;
  return { at: isoOr(item.at, EPOCH), gameId: isValidGameId(item.gameId) ? item.gameId : null, note: text };
}

/** Los ids con una baja activa. */
export function removedIds(list: Denylist): Set<string> {
  return new Set(list.entries.filter(isActive).map((e) => e.id));
}

export type DenylistChange = { list: Denylist; changed: boolean };

/** Suma una baja. Si el id ya tiene una activa, la lista queda igual (y su fecha original). */
export function addTakedown(list: Denylist, id: string, opts: { reason?: string; now?: Date } = {}): DenylistChange {
  if (!isValidGameId(id)) throw new Error(`id inválido: ${JSON.stringify(id)}`);
  if (list.entries.some((e) => e.id === id && isActive(e))) return { list, changed: false };
  const now = (opts.now ?? new Date()).toISOString();
  const reason = cleanReason(opts.reason);
  const entry: TakedownEntry = { id, removedAt: now, ...(reason ? { reason } : {}) };
  return { list: { ...list, updatedAt: now, entries: [...list.entries, entry] }, changed: true };
}

/**
 * Levanta una baja: el juego vuelve a servirse. La entrada no se borra: queda
 * con la fecha en que se levantó y el motivo, para que el registro conserve
 * toda la historia.
 */
export function liftTakedown(list: Denylist, id: string, opts: { reason?: string; now?: Date } = {}): DenylistChange {
  const index = list.entries.findIndex((e) => e.id === id && isActive(e));
  if (index === -1) return { list, changed: false };
  const now = (opts.now ?? new Date()).toISOString();
  const reason = cleanReason(opts.reason);
  const entries = list.entries.map((e, i) => (i === index ? { ...e, liftedAt: now, ...(reason ? { liftReason: reason } : {}) } : e));
  return { list: { ...list, updatedAt: now, entries }, changed: true };
}

/** Anota un aviso que no termina (o todavía no terminó) en una baja. */
export function addNotice(list: Denylist, gameId: string | null, note: string, opts: { now?: Date } = {}): DenylistChange {
  if (gameId !== null && !isValidGameId(gameId)) throw new Error(`id inválido: ${JSON.stringify(gameId)}`);
  const text = cleanReason(note);
  if (!text) throw new Error("el aviso necesita una nota (número de aviso y qué se hizo)");
  const now = (opts.now ?? new Date()).toISOString();
  return { list: { ...list, updatedAt: now, notices: [...list.notices, { at: now, gameId, note: text }] }, changed: true };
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

/** El id del build alojado de una ruta `/games/<id>/...`, o null. */
export function buildIdFromPath(pathname: string): string | null {
  const match = BUILD_RE.exec(pathname);
  if (!match) return null;
  const id = decode(match[1]);
  return isValidGameId(id) ? id : null;
}

/** true si la ruta es un archivo de un build alojado (`/games/<id>/algo.ext`). */
export function isHostedBuildFile(pathname: string): boolean {
  return BUILD_RE.test(pathname) && /\.\w+$/.test(pathname);
}

/**
 * Los archivos de un build que el proxy revisa contra la lista de bajas: la
 * entrada (.html) y los binarios grandes (.wasm, .pck, .data). El resto
 * (imágenes, audio, scripts chicos) se sirve sin pasar por el proxy, para no
 * gastar una función por archivo; sin la entrada no hay juego, y la baja
 * definitiva saca todo en el próximo deploy. Tiene que coincidir con el
 * matcher de src/proxy.ts.
 */
export const TAKEDOWN_CHECKED_EXT = ["html", "htm", "wasm", "pck", "data"] as const;

export function isTakedownCheckedFile(pathname: string): boolean {
  const ext = /\.(\w+)$/.exec(pathname)?.[1];
  return isHostedBuildFile(pathname) && ext !== undefined && (TAKEDOWN_CHECKED_EXT as readonly string[]).includes(ext);
}

/**
 * Qué se sirve en el origen de juegos: sólo los builds (los del catálogo y los
 * de la comunidad) y el SDK. Cualquier
 * otra ruta (la tienda, el perfil, la API, los internos de Next, sw.js,
 * robots.txt) va al hub. Si algo del hub se sirviera ahí, compartiría origen
 * con los juegos (que llevan allow-same-origin): un juego podría llamar a la
 * API del hub como si fuera el hub, o registrar un service worker para todo el
 * dominio.
 */
export function servedOnGamesOrigin(pathname: string): boolean {
  return pathname.startsWith("/games/") || pathname.startsWith("/sdk/") || pathname.startsWith(COMMUNITY_PREFIX);
}
