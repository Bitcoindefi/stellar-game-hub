import { BlobPreconditionFailedError, get, put } from "@vercel/blob";
import { EMPTY_TABLE, mergeScore, parseTable, type GameTable, type RankingRow } from "./model";

/**
 * Dónde viven las tablas: un JSON por juego en un store privado de Vercel
 * Blob (`BLOB_READ_WRITE_TOKEN`). Sin esa variable (desarrollo local, tests)
 * se guardan en memoria, así el resto del hub funciona igual.
 *
 * Varias partidas pueden terminar a la vez, así que cada escritura es
 * condicional: lleva el ETag de lo que se leyó y, si alguien escribió en el
 * medio, se vuelve a leer y se reintenta. Nunca se pisa un puntaje ajeno.
 */

const PREFIX = "rankings/v1";
const ATTEMPTS = 4;

const pathOf = (gameId: string) => `${PREFIX}/${gameId}.json`;

export function rankingsConfigured() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

const memory = new Map<string, GameTable>();

async function readBlob(gameId: string): Promise<{ table: GameTable; etag: string | null }> {
  // useCache: false lee del origen: lo que se va a modificar tiene que ser lo último.
  const found = await get(pathOf(gameId), { access: "private", useCache: false });
  if (!found || found.statusCode !== 200) return { table: EMPTY_TABLE, etag: null };
  const text = await new Response(found.stream).text();
  try {
    return { table: parseTable(JSON.parse(text)), etag: found.blob.etag };
  } catch {
    // Un archivo ilegible no bloquea el ranking: se reemplaza con la próxima marca.
    return { table: EMPTY_TABLE, etag: found.blob.etag };
  }
}

/** La tabla de un juego. Si el almacenamiento falla, devuelve null. */
export async function readTable(gameId: string): Promise<GameTable | null> {
  if (!rankingsConfigured()) return memory.get(gameId) ?? EMPTY_TABLE;
  try {
    return (await readBlob(gameId)).table;
  } catch (error) {
    console.error("[rankings] no se pudo leer", gameId, error);
    return null;
  }
}

export type SubmitResult = "saved" | "kept" | "failed";

/**
 * Anota un puntaje en la tabla de un juego. "saved" si quedó como la marca
 * del jugador, "kept" si ya tenía una igual o mejor.
 */
export async function submitScore(gameId: string, player: string, row: RankingRow): Promise<SubmitResult> {
  if (!rankingsConfigured()) {
    const next = mergeScore(memory.get(gameId) ?? EMPTY_TABLE, player, row);
    if (!next) return "kept";
    memory.set(gameId, next);
    return "saved";
  }

  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    try {
      const { table, etag } = await readBlob(gameId);
      const next = mergeScore(table, player, row);
      if (!next) return "kept";
      await put(pathOf(gameId), JSON.stringify(next), {
        access: "private",
        contentType: "application/json",
        addRandomSuffix: false,
        // Con ETag: sólo si nadie escribió desde la lectura. Sin ETag (tabla
        // nueva): sólo si sigue sin existir. En los dos casos, si otro llegó
        // primero la escritura falla y se reintenta con lo que haya dejado.
        ...(etag ? { ifMatch: etag, allowOverwrite: true } : { allowOverwrite: false }),
      });
      return "saved";
    } catch (error) {
      const raced = error instanceof BlobPreconditionFailedError || /already exists/i.test(String(error));
      if (raced && attempt < ATTEMPTS - 1) continue;
      console.error("[rankings] no se pudo guardar", gameId, error);
      return "failed";
    }
  }
  return "failed";
}
