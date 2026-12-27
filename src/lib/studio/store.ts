import { BlobPreconditionFailedError, del, get, put } from "@vercel/blob";
import { generateClientTokenFromReadWriteToken } from "@vercel/blob/client";
import { TICKET_MS } from "./limits";
import { FAKE_STUDIO } from "@/lib/stellar/studio";
import { EMPTY_REGISTRY, StudioError, packsInUse, parseRegistry, type Change, type Registry } from "./registry";

/**
 * Dónde viven los juegos de la comunidad: el mismo store privado de Vercel Blob
 * que los rankings y las bajas (`BLOB_READ_WRITE_TOKEN`). Un JSON con el
 * registro y un archivo por juego.
 *
 * En desarrollo, con el estudio simulado, es una carpeta de esta máquina
 * (store-local.ts), y nunca el store de verdad aunque esté el token.
 */

const REGISTRY_PATH = "studio/v1/registry.json";
const ATTEMPTS = 5;

/** El permiso para subir un paquete, una sola vez y a un solo lugar. */
export type Ticket = { kind: "blob"; pathname: string; token: string } | { kind: "local"; url: string };

export interface StudioStore {
  read(): Promise<{ registry: Registry; etag: string | null }>;
  /** false si alguien lo cambió desde la lectura. */
  write(registry: Registry, etag: string | null): Promise<boolean>;
  ticket(pack: string, bytes: number, now: Date): Promise<Ticket>;
  /** Los bytes de una parte del paquete, o null si no está. */
  range(pack: string, start: number, length: number): Promise<ReadableStream<Uint8Array> | null>;
  /** El paquete entero, o null si no está. Corta si pesa más de `max`. */
  whole(pack: string, max: number): Promise<Uint8Array | null>;
  remove(packs: string[]): Promise<void>;
}

/**
 * El lugar de un paquete. `salt`, sorteado, hace que cada reserva tenga el suyo y
 * que ninguno se repita: un permiso viejo no sirve para escribir donde está un
 * juego publicado, ni donde estuvo.
 */
export const packPath = (slug: string, version: number, build: string, salt: string) => `studio/v1/packs/${slug}/${version}-${build.slice(0, 16)}-${salt}.pack`;
export const newSalt = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, "0")).join("");

/** Junta un stream en memoria, hasta `max` bytes. */
export async function collect(stream: ReadableStream<Uint8Array>, max: number): Promise<Uint8Array> {
  const chunks: Uint8Array[] = [];
  let total = 0;
  for await (const chunk of stream as unknown as AsyncIterable<Uint8Array>) {
    total += chunk.length;
    if (total > max) throw new StudioError("too_big");
    chunks.push(chunk);
  }
  const out = new Uint8Array(total);
  let at = 0;
  for (const chunk of chunks) {
    out.set(chunk, at);
    at += chunk.length;
  }
  return out;
}

/** Deja pasar sólo una parte de un stream: por si el servidor no hizo caso al pedido parcial y mandó todo. */
export function slice(stream: ReadableStream<Uint8Array>, start: number, length: number): ReadableStream<Uint8Array> {
  let skip = start;
  let left = length;
  return stream.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        const from = Math.min(skip, chunk.length);
        skip -= from;
        const part = chunk.subarray(from, from + left);
        left -= part.length;
        if (part.length > 0) controller.enqueue(part);
        if (left === 0) controller.terminate();
      },
    }),
  );
}

/** El store de verdad. `token`: el que pasa el comando `pnpm studio`; el servidor usa el de su entorno. */
export function blobStore(token?: string): StudioStore {
  const auth = token ? { token } : {};
  return {
    async read() {
      const found = await get(REGISTRY_PATH, { access: "private", useCache: false, ...auth });
      if (!found || found.statusCode !== 200) return { registry: EMPTY_REGISTRY, etag: null };
      return { registry: parseRegistry(JSON.parse(await new Response(found.stream).text())), etag: found.blob.etag };
    },
    async write(registry, etag) {
      try {
        await put(REGISTRY_PATH, JSON.stringify(registry), {
          access: "private",
          contentType: "application/json",
          addRandomSuffix: false,
          ...auth,
          // Igual que los rankings: si alguien escribió desde la lectura, falla y se vuelve a leer.
          ...(etag ? { ifMatch: etag, allowOverwrite: true } : { allowOverwrite: false }),
        });
        return true;
      } catch (error) {
        if (error instanceof BlobPreconditionFailedError || /already exists/i.test(String(error))) return false;
        throw error;
      }
    },
    async ticket(pack, bytes, now) {
      return {
        kind: "blob",
        pathname: pack,
        // El permiso va atado a este archivo, con este tamaño, y no deja pisar uno que ya esté.
        token: await generateClientTokenFromReadWriteToken({
          pathname: pack,
          maximumSizeInBytes: bytes,
          allowedContentTypes: ["application/octet-stream"],
          validUntil: now.getTime() + TICKET_MS,
          addRandomSuffix: false,
          allowOverwrite: false,
          ...auth,
        }),
      };
    },
    async range(pack, start, length) {
      if (length === 0) return new Blob([]).stream();
      const found = await get(pack, { access: "private", headers: { range: `bytes=${start}-${start + length - 1}` }, ...auth });
      if (!found || found.statusCode !== 200) return null;
      return slice(found.stream, found.headers.get("content-range") ? 0 : start, length);
    },
    async whole(pack, max) {
      const found = await get(pack, { access: "private", useCache: false, ...auth });
      return found && found.statusCode === 200 ? collect(found.stream, max) : null;
    },
    async remove(packs) {
      if (packs.length > 0) await del(packs, auth);
    },
  };
}

/** El store de este servidor, o null si no hay dónde guardar. */
export async function studioStore(): Promise<StudioStore | null> {
  // Las dos condiciones se resuelven al compilar: en producción esta rama no existe.
  if (process.env.NODE_ENV !== "production" && FAKE_STUDIO) return (await import("./store-local")).localStore();
  return process.env.BLOB_READ_WRITE_TOKEN ? blobStore() : null;
}

/**
 * Lee el registro, lo cambia y lo guarda. Si otro lo cambió en el medio, se
 * repite con lo que haya dejado. Los paquetes que quedaron de más se borran
 * después de guardar: al revés, un corte dejaría un juego publicado sin archivos.
 * Uno que alguna versión todavía usa no se borra, lo pida quien lo pida.
 */
export async function updateRegistry(store: StudioStore, change: (registry: Registry) => Change): Promise<Registry> {
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const { registry, etag } = await store.read();
    const next = change(registry);
    if (next.registry === registry && next.drop.length === 0) return registry;
    if (!(await store.write(next.registry, etag))) continue;
    const inUse = packsInUse(next.registry);
    const drop = next.drop.filter((pack) => !inUse.has(pack));
    await store.remove(drop).catch((error) => console.error("[studio] no se pudo borrar", drop, error));
    return next.registry;
  }
  throw new StudioError("storage", "demasiados cambios a la vez");
}

/* ----------------------------------------------------- lectura con memoria */

/*
 * Cinco minutos y no uno, como las bajas: cada lectura cuenta para las 10.000 por
 * mes del plan gratuito. Una baja no espera esto: va por su propia lista.
 */
const TTL_MS = 5 * 60_000;
const RETRY_MS = 10_000;
let cache: { registry: Registry | null; until: number } | null = null;
let inflight: Promise<Registry | null> | null = null;

/** Lo leído ya no es lo último: la próxima vez se vuelve a leer. Si Blob no contesta, sigue sirviendo. */
export function refreshRegistry() {
  if (cache) cache = { ...cache, until: 0 };
}

/**
 * El registro para mostrar y servir, con unos minutos de memoria por instancia. Si
 * Blob no responde y no hay nada leído, null: a diferencia de las bajas, acá no
 * saber quiere decir no servir. Es código de desconocidos.
 */
export async function currentRegistry(): Promise<Registry | null> {
  const store = await studioStore().catch(() => null);
  if (!store) return null;
  if (process.env.NODE_ENV !== "production" && FAKE_STUDIO) return (await store.read()).registry;
  if (cache && Date.now() < cache.until) return cache.registry;
  inflight ??= store
    .read()
    .then(({ registry }) => {
      cache = { registry, until: Date.now() + TTL_MS };
      return registry;
    })
    .catch((error) => {
      console.error("[studio] no se pudo leer el registro", error);
      cache = { registry: cache?.registry ?? null, until: Date.now() + RETRY_MS };
      return cache.registry;
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}
