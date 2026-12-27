import type { GameManifest } from "@/lib/games/types";
import { ORIGINS } from "@/lib/games/frame-policy";
import { isAddress } from "@/lib/rankings/model";
import type { Release } from "@/lib/stellar/studio";
import { inspectPack } from "./inspect";
import { PACK_BYTES } from "./limits";
import { ListingError, mediaOf, parseListing, type Listing } from "./listing";
import { isHash, isSlug } from "./listing-slug";
import { communityManifest } from "./manifest";
import { openPack, PackError, sha256 } from "./pack";
import {
  failed,
  findEntry,
  published,
  received,
  REPORT_REASONS,
  reported,
  reserve,
  retired,
  reviewCode,
  sameVersion,
  StudioError,
  type Entry,
  type GameVersion,
  type Note,
  type Registry,
  type ReportReason,
  type VersionState,
} from "./registry";
import { RULES_VERSION } from "./rules-version";
import { packPath, updateRegistry, type StudioStore, type Ticket } from "./store";

/**
 * Lo que hace el servidor con un juego que llega. No hay sesiones ni usuarios:
 *
 *  - Quién es el autor lo dice el contrato. El servidor lee la versión firmada
 *    (`release`) y sólo acepta la ficha y el paquete cuyas huellas estén ahí.
 *  - Quién puede subir el paquete y ver el juego antes de que se publique lo dice
 *    una clave que el autor sortea en su navegador. Su huella va en la ficha que
 *    firma, así que nadie más la puede inventar.
 *
 * Todo lo que llega en el pedido se trata como mentira hasta comprobarlo.
 */
export type ServiceDeps = {
  store: StudioStore;
  release(slug: string): Promise<Release | null>;
  /** La transacción que dice el navegador, si de verdad firmó esa versión. */
  confirmTx(hash: string | null, release: Release): Promise<string | null>;
  /**
   * Lo último que este servidor sabe del registro, con unos minutos de atraso. No
   * gasta: con esto se contesta todo lo que no merece leer Blob ni la red.
   */
  known(): Promise<Registry | null>;
  /** El registro para mostrar, leído hace poco. Para cambiarlo siempre se lee de nuevo. */
  peek(): Promise<Registry | null>;
  /** Algo que no se repita, para el lugar del paquete. */
  salt(): string;
  now(): Date;
};

type Body = Record<string, unknown>;
const KEY = /^[0-9a-f]{32}$/;
const META_CHARS = 24_000;

const bad = (detail: string): never => {
  throw new StudioError("bad_request", detail);
};

/** La versión que está firmada ahora, si coincide con esa ficha. */
async function signedFor(deps: ServiceDeps, slug: string, meta: string): Promise<Release> {
  const release = await deps.release(slug);
  if (!release) throw new StudioError("not_signed");
  if (release.retired) throw new StudioError("retired");
  if (release.meta !== meta) throw new StudioError("not_signed", "la ficha no es la firmada");
  return release;
}

/** 1. Pide lugar para el paquete. Devuelve un permiso para subir ese archivo y ninguno más. */
export async function requestUpload(body: Body, deps: ServiceDeps): Promise<{ ticket: Ticket | null }> {
  const { meta, key, bytes } = body;
  if (typeof meta !== "string" || meta.length > META_CHARS) return bad("meta");
  if (typeof key !== "string" || !KEY.test(key)) return bad("key");
  if (!Number.isSafeInteger(bytes) || (bytes as number) <= 0) return bad("bytes");
  if ((bytes as number) > PACK_BYTES) throw new StudioError("too_big");
  let listing: Listing;
  try {
    listing = parseListing(meta);
  } catch (e) {
    return bad(e instanceof ListingError ? e.field : "meta");
  }
  if (listing.rules !== RULES_VERSION) return bad("rules");
  if ((await sha256(key)) !== listing.key) throw new StudioError("wrong_key");
  const known = await deps.known();
  if (!known) throw new StudioError("storage");
  if (!known.uploads) throw new StudioError("closed");

  const { version, author, build, meta: signed } = await signedFor(deps, listing.slug, await sha256(meta));
  const asked = { version, author, build, meta: signed, listing, pack: packPath(listing.slug, version, build, deps.salt()), bytes: bytes as number, key };
  const now = deps.now();
  let arrived = false as boolean;
  const next = await updateRegistry(deps.store, (registry) => {
    const { live, candidate } = findEntry(registry, listing.slug) ?? {};
    // El paquete ya llegó, y está en revisión o publicado: no hay nada que subir.
    arrived = sameVersion(live, asked) || (sameVersion(candidate, asked) && candidate.state === "review");
    return arrived ? { registry, drop: [] } : reserve(registry, asked, now);
  });
  // El lugar lo dice el registro: un reintento sigue con el que ya tenía.
  return { ticket: arrived ? null : await deps.store.ticket(findEntry(next, listing.slug)!.candidate!.pack, asked.bytes, now) };
}

/** Si no hace falta leer nada para saber que ese juego no está: no se reciben, y no es ninguno de los conocidos. */
const surelyAbsent = (known: Registry | null, slug: string) => known !== null && !known.uploads && !findEntry(known, slug);

/** 2. Avisa que el paquete está subido. El servidor lo baja, lo abre y comprueba que sea el firmado. */
export async function submitPack(body: Body, deps: ServiceDeps): Promise<GameStatus> {
  const { slug, key, tx } = body;
  if (!isSlug(slug)) return bad("slug");
  if (typeof key !== "string" || !KEY.test(key)) return bad("key");
  if (surelyAbsent(await deps.known(), slug)) throw new StudioError("not_found");
  const entry = findEntry((await deps.store.read()).registry, slug);
  const candidate = entry?.candidate;
  // Ya está publicada: no hay nada que revisar.
  if (entry && !candidate && entry.live?.key === key) return statusOf(entry, key);
  if (!entry || !candidate) throw new StudioError("not_found");
  if (candidate.key !== key) throw new StudioError("wrong_key");
  if (candidate.state !== "uploading") return statusOf(entry, key);

  const release = await signedFor(deps, slug, candidate.meta);
  // Entre el permiso y el aviso el autor pudo firmar otra versión.
  if (release.build !== candidate.build || release.version !== candidate.version || release.author !== candidate.author) throw new StudioError("changed");
  const bytes = await deps.store.whole(candidate.pack, candidate.bytes);
  if (!bytes) throw new StudioError("missing_pack");

  let next;
  try {
    const pack = await openPack(bytes, (meta) => mediaOf(parseListing(meta)));
    if (pack.metaHash !== release.meta) throw new PackError("hash_mismatch", "ficha");
    if (pack.build !== release.build) throw new PackError("hash_mismatch", "build");
    const notes = inspectPack(pack, candidate.listing);
    const signed = await deps.confirmTx(isHash(tx) ? tx : null, release);
    next = await updateRegistry(deps.store, (r) => received(r, slug, candidate.pack, { files: pack.files.length, notes, tx: signed }, deps.now()));
  } catch (e) {
    if (!(e instanceof PackError || e instanceof ListingError)) throw e;
    const reason = e instanceof PackError ? `${e.code}: ${e.detail ?? ""}` : `malformed: ${e.field}`;
    next = await updateRegistry(deps.store, (r) => failed(r, slug, candidate.pack, reason, deps.now()));
  }
  return statusOf(findEntry(next, slug)!, key);
}

/** Lo que ve el autor en /estudio. Sin la clave, sólo lo que igual es público o no dice nada de más. */
export type GameStatus = {
  slug: string;
  title: string;
  author: string;
  live: { version: number; build: string; at: string | null } | null;
  candidate: {
    version: number;
    build: string;
    /** El que pide `pnpm studio approve`: nombra esta versión, con su ficha. */
    code: string;
    state: VersionState;
    at: string;
    /** Con la clave: el motivo, lo que vio el chequeo automático y el juego para probarlo. */
    reason: string | null;
    notes: Note[];
    preview: GameManifest | null;
  } | null;
  retiredAt: string | null;
  /** Lo último que mandó, para no escribir la ficha de nuevo: lo publicado es público, lo demás pide la clave. */
  draft: { listing: Listing; images: string[]; video: string | null } | null;
};

function statusOf(entry: Entry, key: string | null): GameStatus {
  const { live, candidate } = entry;
  const mine = (v: GameVersion) => key !== null && v.key === key;
  const origin = ORIGINS.gamesOrigin ?? null;
  const readable = candidate?.state === "review" && mine(candidate) ? candidate : live;
  const shown = readable && communityManifest(readable, { origin, preview: readable === candidate }).community!;
  return {
    slug: entry.slug,
    title: (live ?? candidate)?.listing.title ?? entry.slug,
    author: entry.author,
    live: live && { version: live.version, build: live.build, at: live.decidedAt },
    candidate: candidate && {
      version: candidate.version,
      build: candidate.build,
      code: reviewCode(candidate),
      state: candidate.state,
      at: candidate.sentAt,
      reason: mine(candidate) ? candidate.reason : null,
      notes: mine(candidate) ? candidate.notes : [],
      preview: mine(candidate) && candidate.state === "review" ? communityManifest(candidate, { origin, preview: true }) : null,
    },
    retiredAt: entry.retiredAt,
    draft: readable && shown ? { listing: readable.listing, images: shown.images, video: shown.video?.url ?? null } : null,
  };
}

/** 3. El estado de los juegos de una cuenta, y de los que se piden con su clave. */
export async function studioStatus(body: Body, deps: ServiceDeps): Promise<{ open: boolean; games: GameStatus[] }> {
  const author = isAddress(body.author) ? body.author : null;
  const keys = (body.keys && typeof body.keys === "object" ? body.keys : {}) as Record<string, unknown>;
  const keyOf = (slug: string) => {
    const key = Object.hasOwn(keys, slug) ? keys[slug] : null;
    return typeof key === "string" && KEY.test(key) ? key : null;
  };
  const mine = (e: Entry) => (author !== null && e.author === author) || (keyOf(e.slug) !== null && [e.live?.key, e.candidate?.key].includes(keyOf(e.slug)!));
  let registry = await deps.known();
  // Se vuelve a leer sólo para quien tiene algo acá, o dice que lo acaba de mandar.
  if (registry && (registry.entries.some(mine) || (registry.uploads && Object.keys(keys).some((slug) => isSlug(slug) && keyOf(slug))))) registry = await deps.peek();
  if (!registry) throw new StudioError("storage");
  return { open: registry.uploads, games: registry.entries.filter(mine).map((e) => statusOf(e, keyOf(e.slug))) };
}

/** 4. El autor retiró su juego en el contrato: el hub lo lee de ahí y lo saca. No hace falta saber quién avisa. */
export async function retireGame(body: Body, deps: ServiceDeps): Promise<{ retired: true }> {
  const { slug } = body;
  if (!isSlug(slug)) return bad("slug");
  if (!(await deps.release(slug))?.retired) throw new StudioError("not_signed");
  if (surelyAbsent(await deps.known(), slug)) return { retired: true };
  await updateRegistry(deps.store, (r) => retired(r, slug, deps.now()));
  return { retired: true };
}

/** 5. Una denuncia. Sin textos libres: nadie deja ahí datos de otra persona. */
export async function reportGame(body: Body, deps: ServiceDeps): Promise<{ reported: true }> {
  const { slug, reason } = body;
  if (!isSlug(slug)) return bad("slug");
  if (!REPORT_REASONS.includes(reason as ReportReason)) return bad("reason");
  const known = await deps.known();
  if (known && !findEntry(known, slug)?.live) throw new StudioError("not_found");
  await updateRegistry(deps.store, (r) => reported(r, slug, reason as ReportReason, deps.now()));
  return { reported: true };
}

/** Lo que sirve el hub ahora, para compararlo con el contrato (pnpm verify:game). */
export type ServedGame = { slug: string; author: string; version: number; build: string; meta: string; tx: string | null };

export async function servedGames(deps: Pick<ServiceDeps, "peek">): Promise<ServedGame[]> {
  const registry = await deps.peek();
  if (!registry) throw new StudioError("storage");
  return published(registry).map(({ slug, live }) => ({
    slug,
    author: live!.author,
    version: live!.version,
    build: live!.build,
    meta: live!.meta,
    tx: live!.tx,
  }));
}
