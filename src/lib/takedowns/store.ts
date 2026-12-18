import { get } from "@vercel/blob";
import { DENYLIST_PATH, EMPTY_DENYLIST, parseDenylist, parseIdList, removedIds, type Denylist } from "./model";

/**
 * Dónde vive la lista de bajas: un JSON privado en el mismo store de Vercel
 * Blob que los rankings (`BLOB_READ_WRITE_TOKEN`). La escribe sólo
 * scripts/takedown.ts; el hub sólo la lee.
 *
 * Sin token (desarrollo local, tests, un deploy sin store) no hay bajas, salvo
 * las de `SGH_TAKEDOWNS_EXTRA` (ids separados por coma, para probar en local).
 *
 * Se lee en cada pedido que la necesita, con un cache en memoria de un minuto
 * por instancia: una baja llega a todo el sitio en uno o dos minutos, sin
 * redeploy. Si Blob no responde a tiempo, se sigue con la última lista
 * conocida y se reintenta a los diez segundos. Si nunca se pudo leer, no hay
 * bajas: el hub prefiere seguir andando a cortar todo por una falla de Blob.
 */

const TTL_MS = 60_000;
const RETRY_MS = 10_000;
const TIMEOUT_MS = 1_500;

export function takedownsConfigured() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

/** La lista guardada y su ETag (para escribir sin pisar un cambio ajeno). */
export async function readDenylistBlob(token?: string): Promise<{ list: Denylist; etag: string | null }> {
  const found = await get(DENYLIST_PATH, { access: "private", useCache: false, ...(token ? { token } : {}) });
  if (!found || found.statusCode !== 200) return { list: EMPTY_DENYLIST, etag: null };
  const text = await new Response(found.stream).text();
  // Un JSON roto tira error a propósito: el script no lo pisa y el hub sigue
  // con la última lista que pudo leer.
  return { list: parseDenylist(JSON.parse(text)), etag: found.blob.etag };
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`sin respuesta en ${ms} ms`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

let cache: { ids: ReadonlySet<string>; until: number } | null = null;
let inflight: Promise<ReadonlySet<string>> | null = null;

/** Para los tests: olvida lo que se leyó. */
export function resetTakedownCache() {
  cache = null;
  inflight = null;
}

/** Los ids dados de baja ahora. Nunca tira error. */
export async function removedGameIds(): Promise<ReadonlySet<string>> {
  const extra = parseIdList(process.env.SGH_TAKEDOWNS_EXTRA);
  if (!takedownsConfigured()) return new Set(extra);
  if (cache && Date.now() < cache.until) return cache.ids;
  if (!inflight) {
    inflight = (async () => {
      try {
        const { list } = await withTimeout(readDenylistBlob(), TIMEOUT_MS);
        const ids = new Set([...removedIds(list), ...extra]);
        cache = { ids, until: Date.now() + TTL_MS };
        return ids;
      } catch (error) {
        console.error("[takedowns] no se pudo leer la lista de bajas", error);
        const ids = cache?.ids ?? new Set(extra);
        cache = { ids, until: Date.now() + RETRY_MS };
        return ids;
      } finally {
        inflight = null;
      }
    })();
  }
  return inflight;
}
