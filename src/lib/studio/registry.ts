import { isAddress } from "@/lib/rankings/model";
import { LIMITS, PACK_BYTES, RESERVATION_MS, TICKET_MS } from "./limits";
import { checkListing, cleanLine, isHash, isSlug, type Listing } from "./listing";

/**
 * El registro de los juegos de la comunidad: qué mandó cada autor, qué se
 * aprobó y qué no. Es un solo JSON privado en Vercel Blob (ver store.ts), y acá
 * está toda su lógica, sin red: cada función recibe el registro y devuelve el
 * siguiente.
 *
 * Un juego tiene hasta dos versiones: la publicada (`live`) y la que espera
 * revisión (`candidate`). Una versión nueva no toca a la publicada hasta que
 * alguien la aprueba.
 */

export type NoteCode =
  | "external_hosts"
  | "mining"
  | "wallet"
  | "payments"
  | "ads"
  | "password"
  | "webrtc"
  | "threads"
  | "indexeddb"
  | "similar_name"
  | "no_shim";
/** Algo que vio el chequeo automático. No decide nada: es para quien revisa. */
export type Note = { code: NoteCode; detail: string };

export type VersionState =
  /** Tiene permiso para subir y todavía no llegó el paquete. */
  | "uploading"
  | "review"
  | "approved"
  | "rejected"
  /** El paquete llegó y no era lo que se firmó, o no pasó el chequeo. */
  | "failed";

export type GameVersion = {
  /** El número que le puso el contrato. */
  version: number;
  author: string;
  build: string;
  meta: string;
  /** La transacción que la firmó, si se pudo comprobar en la red. */
  tx: string | null;
  listing: Listing;
  /** Dónde está el paquete en Blob, y cuánto ocupa. */
  pack: string;
  bytes: number;
  files: number;
  /** La clave del enlace privado del autor. No sale del servidor. */
  key: string;
  state: VersionState;
  sentAt: string;
  notes: Note[];
  reason: string | null;
  decidedAt: string | null;
};

export type Entry = {
  slug: string;
  author: string;
  live: GameVersion | null;
  candidate: GameVersion | null;
  /** Cuándo la retiró su autor. */
  retiredAt: string | null;
};

export const REPORT_REASONS = ["scam", "illegal", "copied", "asks_data", "broken"] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];
export type Reports = { total: number; reasons: Partial<Record<ReportReason, number>>; lastAt: string };

export type Registry = {
  format: 1;
  updatedAt: string | null;
  /** Los dos interruptores: si se reciben juegos, y si se muestran y se sirven los publicados. */
  uploads: boolean;
  games: boolean;
  /** Lo gastado este mes ("2026-12"). */
  month: { id: string; uploads: number; reports: number; byAuthor: Record<string, number> };
  entries: Entry[];
  reports: Record<string, Reports>;
  /**
   * Paquetes ya descartados cuyo permiso para subir puede seguir vigente: el
   * archivo podría volver a aparecer. Ocupan lugar hasta que se barren.
   */
  orphans: { pack: string; bytes: number; at: string }[];
};

/** Sin registro todavía: no se recibe nada hasta que el dueño lo abra (`pnpm studio open`). */
export const EMPTY_REGISTRY: Registry = {
  format: 1,
  updatedAt: null,
  uploads: false,
  games: true,
  month: { id: "", uploads: 0, reports: 0, byAuthor: {} },
  entries: [],
  reports: {},
  orphans: [],
};

export type StudioErrorCode =
  | "off"
  | "closed"
  | "bad_request"
  | "not_signed"
  | "retired"
  | "wrong_key"
  | "too_big"
  | "name_taken"
  | "queue_full"
  | "hub_full"
  | "author_limit"
  | "month_limit"
  | "not_found"
  | "changed"
  | "missing_pack"
  | "busy"
  | "storage"
  | "network";

export class StudioError extends Error {
  constructor(
    public readonly code: StudioErrorCode,
    detail?: string,
  ) {
    super(detail ? `${code}: ${detail}` : code);
    this.name = "StudioError";
  }
}

const fail = (code: StudioErrorCode, detail?: string): never => {
  throw new StudioError(code, detail);
};

/* ---------------------------------------------------------------- lectura */

type Raw = Record<string, unknown>;
const record = (v: unknown): Raw => (v && typeof v === "object" && !Array.isArray(v) ? (v as Raw) : {});
const text = (v: unknown) => (typeof v === "string" ? v : null);
const count = (v: unknown) => (Number.isSafeInteger(v) && (v as number) >= 0 ? (v as number) : 0);

const STATES: readonly VersionState[] = ["uploading", "review", "approved", "rejected", "failed"];

/** Una versión guardada, o null si está rota: no se muestra ni se sirve algo que no se entiende. */
function parseVersion(value: unknown): GameVersion | null {
  if (!value) return null;
  const v = record(value);
  if (!isAddress(v.author) || !isHash(v.build) || !isHash(v.meta) || !STATES.includes(v.state as VersionState) || !text(v.pack) || !text(v.key) || !text(v.sentAt)) return null;
  let listing: Listing;
  try {
    listing = checkListing(v.listing);
  } catch {
    return null;
  }
  return {
    version: count(v.version),
    author: v.author,
    build: v.build,
    meta: v.meta,
    tx: isHash(v.tx) ? v.tx : null,
    listing,
    pack: v.pack as string,
    bytes: count(v.bytes),
    files: count(v.files),
    key: v.key as string,
    state: v.state as VersionState,
    sentAt: v.sentAt as string,
    notes: Array.isArray(v.notes) ? v.notes.map(record).map((n) => ({ code: n.code as NoteCode, detail: text(n.detail) ?? "" })) : [],
    reason: text(v.reason),
    decidedAt: text(v.decidedAt),
  };
}

/** Lee el registro guardado. Una entrada rota se descarta; algo que no es un registro, tira error. */
export function parseRegistry(value: unknown): Registry {
  const raw = record(value);
  if (raw.format !== 1 || !Array.isArray(raw.entries)) throw new Error("no es un registro de la comunidad");
  const month = record(raw.month);
  const entries: Entry[] = [];
  for (const item of raw.entries.map(record)) {
    if (!isSlug(item.slug) || !isAddress(item.author) || entries.some((e) => e.slug === item.slug)) continue;
    const live = parseVersion(item.live);
    entries.push({
      slug: item.slug,
      author: item.author,
      live: live?.state === "approved" ? live : null,
      candidate: parseVersion(item.candidate),
      retiredAt: text(item.retiredAt),
    });
  }
  return {
    format: 1,
    updatedAt: text(raw.updatedAt),
    uploads: raw.uploads === true,
    games: raw.games === true,
    month: {
      id: text(month.id) ?? "",
      uploads: count(month.uploads),
      reports: count(month.reports),
      byAuthor: Object.fromEntries(Object.entries(record(month.byAuthor)).map(([k, n]) => [k, count(n)])),
    },
    entries,
    reports: Object.fromEntries(
      Object.entries(record(raw.reports))
        .filter(([slug]) => isSlug(slug))
        .map(([slug, r]) => {
          const { total, reasons, lastAt } = record(r);
          return [slug, { total: count(total), reasons: Object.fromEntries(REPORT_REASONS.map((k) => [k, count(record(reasons)[k])] as const).filter(([, n]) => n > 0)), lastAt: text(lastAt) ?? "" }];
        }),
    ),
    orphans: (Array.isArray(raw.orphans) ? raw.orphans.map(record) : []).flatMap((o) => (text(o.pack) && text(o.at) ? [{ pack: o.pack as string, bytes: count(o.bytes), at: o.at as string }] : [])),
  };
}

export const findEntry = (reg: Registry, slug: string) => reg.entries.find((e) => e.slug === slug);
/** Lo que ocupa en Blob. Una versión rechazada o fallida ya no tiene paquete. */
const holds = (v: GameVersion | null) => (v && (v.state === "uploading" || v.state === "review" || v.state === "approved") ? v.bytes : 0);
export const usedBytes = (reg: Registry) =>
  reg.entries.reduce((n, e) => n + holds(e.live) + holds(e.candidate), 0) + reg.orphans.reduce((n, o) => n + o.bytes, 0);
export const waiting = (reg: Registry) => reg.entries.filter((e) => e.candidate?.state === "review" || e.candidate?.state === "uploading");
/** Los publicados, del más nuevo al más viejo. */
export const published = (reg: Registry) =>
  reg.games ? reg.entries.filter((e) => e.live && !e.retiredAt).sort((a, b) => (b.live!.decidedAt ?? "").localeCompare(a.live!.decidedAt ?? "")) : [];

/* ---------------------------------------------------------------- cambios */

/** El registro que sigue, y los paquetes que ya no hacen falta (se borran después de guardarlo). */
export type Change = { registry: Registry; drop: string[] };

const monthId = (now: Date) => now.toISOString().slice(0, 7);
const thisMonth = (reg: Registry, now: Date): Registry["month"] => (reg.month.id === monthId(now) ? reg.month : { id: monthId(now), uploads: 0, reports: 0, byAuthor: {} });

function withEntry(reg: Registry, entry: Entry, now: Date): Registry {
  const rest = reg.entries.filter((e) => e.slug !== entry.slug);
  // Una entrada sin versiones ni historia no dice nada: se saca.
  const keep = entry.live || entry.candidate || entry.retiredAt;
  return { ...reg, updatedAt: now.toISOString(), entries: keep ? [...rest, entry] : rest };
}

const age = (at: string, now: Date) => now.getTime() - Date.parse(at);
const expired = (at: string, now: Date) => !(age(at, now) < RESERVATION_MS);

/** Los paquetes que alguna versión usa. Uno de éstos no se borra nunca (ver `updateRegistry`). */
export const packsInUse = (reg: Registry) => new Set(reg.entries.flatMap((e) => [e.live, e.candidate]).filter((v) => holds(v) > 0).map((v) => v!.pack));

/**
 * Descarta paquetes. Se borran enseguida, pero si el permiso con que se
 * subieron puede seguir vigente quedan anotados, para borrarlos otra vez cuando
 * venza: sin eso, se podría llenar el almacenamiento con archivos que el
 * registro no conoce.
 */
function discard(reg: Registry, versions: (GameVersion | null | undefined)[], now: Date): Change {
  const gone = versions.filter((v): v is GameVersion => Boolean(v) && holds(v!) > 0);
  const orphans = gone.filter((v) => !expired(v.sentAt, now)).map(({ pack, bytes }) => ({ pack, bytes, at: now.toISOString() }));
  return { registry: { ...reg, orphans: [...reg.orphans, ...orphans] }, drop: gone.map((v) => v.pack) };
}

/** Suelta las reservas que nunca recibieron su paquete, y borra del todo lo descartado. */
export function sweep(reg: Registry, now: Date): Change {
  const old = reg.orphans.filter((o) => expired(o.at, now));
  let registry = old.length > 0 ? { ...reg, orphans: reg.orphans.filter((o) => !old.includes(o)) } : reg;
  const drop = old.map((o) => o.pack);
  for (const entry of reg.entries) {
    const { candidate } = entry;
    if (candidate?.state !== "uploading" || !expired(candidate.sentAt, now)) continue;
    drop.push(candidate.pack);
    registry = withEntry(registry, { ...entry, candidate: null }, now);
  }
  const inUse = packsInUse(registry);
  return { registry, drop: drop.filter((pack) => !inUse.has(pack)) };
}

export type Reservation = Pick<GameVersion, "version" | "author" | "build" | "meta" | "listing" | "pack" | "bytes" | "key">;

/** Si una versión guardada es exactamente la que se firmó. */
export const sameVersion = (v: GameVersion | null | undefined, asked: Pick<GameVersion, "version" | "author" | "build" | "meta">): v is GameVersion =>
  Boolean(v) && v!.version === asked.version && v!.author === asked.author && v!.build === asked.build && v!.meta === asked.meta;

/**
 * Guarda lugar para un paquete que se va a subir. Se llama con lo que ya se
 * leyó del contrato, así que el autor y las huellas son los firmados. Todos los
 * topes se miden acá, antes de dar permiso para escribir en Blob.
 *
 * `asked.pack` es un lugar nuevo, que no se usó nunca. Un reintento sigue con el
 * que ya tenía, así que el lugar que vale es el de la candidata que queda.
 */
export function reserve(reg: Registry, asked: Reservation, now: Date): Change {
  if (!reg.uploads) fail("closed");
  const { slug } = asked.listing;
  const before = findEntry(reg, slug);
  const { candidate } = before ?? { candidate: null };
  // Lo publicado no se vuelve a subir: nadie recibe un permiso que tenga que ver con esa versión.
  if (sameVersion(before?.live, asked)) fail("changed", "esa versión ya está publicada");
  if (sameVersion(candidate, asked)) {
    if (candidate.state === "review") fail("changed", "esa versión ya está en revisión");
    // Un reintento de la misma subida no gasta de nuevo, mientras el permiso que recibe venza antes que la reserva.
    if (candidate.state === "uploading" && candidate.bytes === asked.bytes && age(candidate.sentAt, now) < RESERVATION_MS - TICKET_MS) return { registry: reg, drop: [] };
  }
  if (before && before.author !== asked.author && (before.live || before.candidate)) fail("name_taken");
  if (asked.bytes > PACK_BYTES) fail("too_big");

  const swept = sweep(reg, now);
  // Lo que se reemplaza sigue ocupando lugar mientras su permiso pueda usarse (ver `discard`).
  const cleared = discard(swept.registry, [candidate], now);
  const others = { ...cleared.registry, entries: cleared.registry.entries.filter((e) => e.slug !== slug) };
  // Uno rechazado no cuenta: el autor tiene que poder intentar con otro.
  const mine = others.entries.filter((e) => e.author === asked.author && holds(e.live) + holds(e.candidate) > 0);
  if (waiting(others).length >= LIMITS.queue) fail("queue_full");
  if (mine.length >= LIMITS.authorGames) fail("author_limit");
  if (waiting({ ...others, entries: mine }).length >= LIMITS.authorQueue) fail("author_limit");
  if (usedBytes(others) + holds(before?.live ?? null) + asked.bytes > LIMITS.hubBytes) fail("hub_full");
  const month = thisMonth(reg, now);
  const byMe = month.byAuthor[asked.author] ?? 0;
  if (month.uploads >= LIMITS.monthUploads || byMe >= LIMITS.authorMonthUploads) fail("month_limit");

  const next: GameVersion = { ...asked, tx: null, files: 0, state: "uploading", sentAt: now.toISOString(), notes: [], reason: null, decidedAt: null };
  const entry: Entry = { slug, author: asked.author, live: before?.live ?? null, candidate: next, retiredAt: before?.retiredAt ?? null };
  return {
    registry: { ...withEntry(cleared.registry, entry, now), month: { ...month, uploads: month.uploads + 1, byAuthor: { ...month.byAuthor, [asked.author]: byMe + 1 } } },
    drop: [...swept.drop, ...cleared.drop],
  };
}

function candidateOf(reg: Registry, slug: string, ...states: VersionState[]): { entry: Entry; candidate: GameVersion } {
  const entry = findEntry(reg, slug);
  const candidate = entry?.candidate;
  if (!entry || !candidate || !states.includes(candidate.state)) throw new StudioError("not_found", slug);
  return { entry, candidate };
}

/** Llegó el paquete y es lo que se firmó: pasa a la lista de espera. */
export function received(reg: Registry, slug: string, pack: string, found: { files: number; notes: Note[]; tx: string | null }, now: Date): Change {
  const { entry, candidate } = candidateOf(reg, slug, "uploading");
  if (candidate.pack !== pack) fail("changed");
  return { registry: withEntry(reg, { ...entry, candidate: { ...candidate, ...found, state: "review", sentAt: now.toISOString() } }, now), drop: [] };
}

/** El paquete no sirve. Queda el motivo, para que el autor lo vea, y se borra el archivo. */
export function failed(reg: Registry, slug: string, pack: string, reason: string, now: Date): Change {
  const { entry, candidate } = candidateOf(reg, slug, "uploading");
  if (candidate.pack !== pack) fail("changed");
  const cleared = discard(reg, [candidate], now);
  return { ...cleared, registry: withEntry(cleared.registry, { ...entry, candidate: { ...candidate, state: "failed", reason: reason.slice(0, 300), decidedAt: now.toISOString() } }, now) };
}

/**
 * El código de lo que se revisó: el número que le puso el contrato, el build y
 * la ficha. El contrato no repite un número, así que un código nombra una sola
 * versión, con su título, sus imágenes y sus links.
 */
export const reviewCode = (v: Pick<GameVersion, "version" | "build" | "meta">) => `${v.version}-${v.build.slice(0, 16)}-${v.meta.slice(0, 16)}`;
export const isReviewCode = (value: unknown): value is string => typeof value === "string" && /^\d{1,9}-[0-9a-f]{16}-[0-9a-f]{16}$/.test(value);

/**
 * La decisión del dueño. Pide el código de lo que revisó: si el autor mandó otra
 * cosa mientras tanto, aunque sea sólo otra ficha, no se decide sin mirarla.
 */
function reviewed(reg: Registry, slug: string, code: string) {
  const { entry, candidate } = candidateOf(reg, slug, "review");
  if (!isReviewCode(code)) fail("bad_request", "hace falta el código entero que muestra `pnpm studio show`");
  if (reviewCode(candidate) !== code) fail("changed", `lo que espera revisión ahora es ${reviewCode(candidate)}`);
  return { entry, candidate };
}

export function approve(reg: Registry, slug: string, code: string, now: Date): Change {
  const { entry, candidate } = reviewed(reg, slug, code);
  const cleared = discard(reg, [entry.live], now);
  return {
    ...cleared,
    registry: withEntry(cleared.registry, { slug, author: candidate.author, live: { ...candidate, state: "approved", reason: null, decidedAt: now.toISOString() }, candidate: null, retiredAt: null }, now),
  };
}

export function reject(reg: Registry, slug: string, code: string, reason: string, now: Date): Change {
  const { entry, candidate } = reviewed(reg, slug, code);
  const why = cleanLine(reason).slice(0, 300);
  if (!why) fail("bad_request", "un rechazo lleva motivo: es lo que lee el autor");
  const cleared = discard(reg, [candidate], now);
  return { ...cleared, registry: withEntry(cleared.registry, { ...entry, candidate: { ...candidate, state: "rejected", reason: why, decidedAt: now.toISOString() } }, now) };
}

/** El autor lo retiró en el contrato: deja de mostrarse y se borran sus archivos. */
export function retired(reg: Registry, slug: string, now: Date): Change {
  const entry = findEntry(reg, slug);
  if (!entry || entry.retiredAt) return { registry: reg, drop: [] };
  const cleared = discard(reg, [entry.live, entry.candidate], now);
  return { ...cleared, registry: withEntry(cleared.registry, { ...entry, live: null, candidate: null, retiredAt: now.toISOString() }, now) };
}

/** Anota una denuncia. No esconde nada por su cuenta: si no, alcanzaría con denunciar para bajar el juego de otro. */
export function reported(reg: Registry, slug: string, reason: ReportReason, now: Date): Change {
  const entry = findEntry(reg, slug);
  if (!entry?.live) throw new StudioError("not_found", slug);
  const month = thisMonth(reg, now);
  if (month.reports >= LIMITS.monthReports) fail("month_limit");
  const before = reg.reports[slug] ?? { total: 0, reasons: {}, lastAt: "" };
  const reports: Reports = { total: before.total + 1, reasons: { ...before.reasons, [reason]: (before.reasons[reason] ?? 0) + 1 }, lastAt: now.toISOString() };
  return { registry: { ...reg, updatedAt: now.toISOString(), month: { ...month, reports: month.reports + 1 }, reports: { ...reg.reports, [slug]: reports } }, drop: [] };
}

export function setSwitch(reg: Registry, name: "uploads" | "games", on: boolean, now: Date): Change {
  return { registry: reg[name] === on ? reg : { ...reg, [name]: on, updatedAt: now.toISOString() }, drop: [] };
}
