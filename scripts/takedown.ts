/**
 * Da de baja un juego, o levanta la baja, sin redeploy: cambia la lista de
 * bajas en Vercel Blob (takedowns/v1/denylist.json, en el store del hub). En
 * uno o dos minutos la ficha, el launcher y el build del juego responden 410
 * en el hub y en el origen de juegos, y el juego sale de la tienda, la
 * búsqueda y el sitemap.
 *
 *   TAKEDOWN_BLOB_TOKEN=... pnpm takedown list
 *   TAKEDOWN_BLOB_TOKEN=... pnpm takedown add <id> "aviso 2026-12-18, motivo"
 *   TAKEDOWN_BLOB_TOKEN=... pnpm takedown remove <id>
 *
 * TAKEDOWN_BLOB_TOKEN es el token de lectura y escritura del store de Blob
 * del hub (en Vercel: Storage, el store, ".env.local"). Sin esa variable el
 * script no hace nada. El motivo queda en el registro: un número de aviso o
 * una frase, nunca datos personales de quien lo mandó.
 */
import { BlobPreconditionFailedError, put } from "@vercel/blob";
import { getGame } from "../src/lib/games/catalog";
import { parseTakedownArgs, takedownToken, USAGE, type TakedownCommand } from "../src/lib/takedowns/cli";
import { addTakedown, DENYLIST_PATH, liftTakedown, type Denylist } from "../src/lib/takedowns/model";
import { readDenylistBlob } from "../src/lib/takedowns/store";

const ATTEMPTS = 4;

function show(list: Denylist) {
  if (list.entries.length === 0) {
    console.log("No hay juegos dados de baja.");
    return;
  }
  for (const e of list.entries) console.log(`${e.removedAt}  ${e.id}${e.reason ? `  (${e.reason})` : ""}`);
}

async function change(command: Exclude<TakedownCommand, { kind: "list" }>, token: string) {
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const { list, etag } = await readDenylistBlob(token);
    const next = command.kind === "add" ? addTakedown(list, command.id, { reason: command.reason }) : liftTakedown(list, command.id);
    if (!next.changed) {
      console.log(command.kind === "add" ? `${command.id} ya estaba dado de baja.` : `${command.id} no estaba dado de baja.`);
      return;
    }
    try {
      await put(DENYLIST_PATH, `${JSON.stringify(next.list, null, 2)}\n`, {
        access: "private",
        token,
        contentType: "application/json",
        addRandomSuffix: false,
        // Igual que los rankings: si alguien cambió la lista desde la lectura,
        // la escritura falla y se vuelve a leer. Nunca se pisa una baja ajena.
        ...(etag ? { ifMatch: etag, allowOverwrite: true } : { allowOverwrite: false }),
      });
      console.log(command.kind === "add" ? `Listo: ${command.id} dado de baja.` : `Listo: ${command.id} vuelve a servirse.`);
      console.log("Llega a todo el sitio en uno o dos minutos. La lista queda así:");
      show(next.list);
      return;
    } catch (error) {
      const raced = error instanceof BlobPreconditionFailedError || /already exists/i.test(String(error));
      if (raced && attempt < ATTEMPTS - 1) continue;
      throw error;
    }
  }
}

async function main() {
  const token = takedownToken(process.env);
  if (!token) {
    console.error("Falta TAKEDOWN_BLOB_TOKEN: el token de lectura y escritura del store de Blob del hub.");
    console.error("El script no lee .env ni BLOB_READ_WRITE_TOKEN: el token se pasa a mano, cada vez.");
    console.error(USAGE);
    process.exit(2);
  }
  const parsed = parseTakedownArgs(process.argv.slice(2));
  if (!parsed.ok) {
    console.error(parsed.error);
    console.error(USAGE);
    process.exit(2);
  }
  const { command } = parsed;
  if (command.kind === "list") {
    show((await readDenylistBlob(token)).list);
    return;
  }
  if (command.kind === "add" && !command.force && !getGame(command.id)) {
    console.error(`${command.id} no está en el catálogo. Si igual hay que darlo de baja, agregá --force.`);
    process.exit(2);
  }
  await change(command, token);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
