/**
 * Da de baja un juego, levanta la baja o anota un aviso, sin redeploy: cambia
 * el registro de bajas en Vercel Blob (takedowns/v1/denylist.json, en el
 * store del hub). En uno o dos minutos la ficha, el launcher y el build del
 * juego responden 410 en el hub y en el origen de juegos, y el juego sale de
 * la tienda, la búsqueda y el sitemap.
 *
 *   TAKEDOWN_BLOB_TOKEN=... pnpm takedown list
 *   TAKEDOWN_BLOB_TOKEN=... pnpm takedown add <id> "aviso 2026-12-18 #3, motivo"
 *   TAKEDOWN_BLOB_TOKEN=... pnpm takedown remove <id> "contranotificación #4"
 *   TAKEDOWN_BLOB_TOKEN=... pnpm takedown note <id|-> "aviso #5: créditos corregidos"
 *
 * El registro sólo crece: levantar una baja le anota la fecha y el motivo en
 * vez de borrarla, y los avisos sin baja quedan en su propia lista.
 *
 * TAKEDOWN_BLOB_TOKEN es el token de lectura y escritura del store de Blob
 * del hub (en Vercel: Storage, el store, ".env.local"). Sin esa variable el
 * script no hace nada. Los motivos y las notas quedan en el registro: un
 * número de aviso o una frase, nunca datos personales de quien lo mandó.
 */
import { BlobPreconditionFailedError, put } from "@vercel/blob";
import { getGame } from "../src/lib/games/catalog";
import { parseTakedownArgs, takedownToken, USAGE, type TakedownCommand } from "../src/lib/takedowns/cli";
import { addNotice, addTakedown, DENYLIST_PATH, liftTakedown, type Denylist, type DenylistChange } from "../src/lib/takedowns/model";
import { readDenylistBlob } from "../src/lib/takedowns/store";
import { communitySlug } from "../src/lib/studio/ids";

const ATTEMPTS = 4;

function show(list: Denylist) {
  if (list.entries.length === 0 && list.notices.length === 0) {
    console.log("El registro está vacío: ninguna baja ni aviso.");
    return;
  }
  const active = list.entries.filter((e) => !e.liftedAt);
  const lifted = list.entries.filter((e) => e.liftedAt);
  console.log(active.length ? "Bajas activas:" : "No hay juegos dados de baja.");
  for (const e of active) console.log(`  ${e.removedAt}  ${e.id}${e.reason ? `  (${e.reason})` : ""}`);
  if (lifted.length) {
    console.log("Bajas levantadas:");
    for (const e of lifted) {
      console.log(`  ${e.removedAt}  ${e.id}${e.reason ? `  (${e.reason})` : ""}  levantada ${e.liftedAt}${e.liftReason ? `  (${e.liftReason})` : ""}`);
    }
  }
  if (list.notices.length) {
    console.log("Avisos sin baja:");
    for (const n of list.notices) console.log(`  ${n.at}  ${n.gameId ?? "-"}  ${n.note}`);
  }
}

type Change = Exclude<TakedownCommand, { kind: "list" }>;

function apply(command: Change, list: Denylist): DenylistChange {
  if (command.kind === "add") return addTakedown(list, command.id, { reason: command.reason });
  if (command.kind === "remove") return liftTakedown(list, command.id, { reason: command.reason });
  return addNotice(list, command.id, command.note);
}

function unchanged(command: Change) {
  return command.kind === "add" ? `${command.id} ya estaba dado de baja.` : command.kind === "remove" ? `${command.id} no estaba dado de baja.` : "Nada que anotar.";
}

function done(command: Change) {
  if (command.kind === "add") return `Listo: ${command.id} dado de baja.`;
  if (command.kind === "remove") return `Listo: ${command.id} vuelve a servirse. La baja queda en el registro como levantada.`;
  return "Listo: aviso anotado.";
}

async function change(command: Change, token: string) {
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const { list, etag } = await readDenylistBlob(token);
    const next = apply(command, list);
    if (!next.changed) {
      console.log(unchanged(command));
      return;
    }
    try {
      await put(DENYLIST_PATH, `${JSON.stringify(next.list, null, 2)}\n`, {
        access: "private",
        token,
        contentType: "application/json",
        addRandomSuffix: false,
        // Igual que los rankings: si alguien cambió la lista desde la lectura,
        // la escritura falla y se vuelve a leer. Nunca se pisa un cambio ajeno.
        ...(etag ? { ifMatch: etag, allowOverwrite: true } : { allowOverwrite: false }),
      });
      console.log(done(command));
      if (command.kind !== "note") console.log("Llega a todo el sitio en uno o dos minutos.");
      console.log("El registro queda así:");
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
  // Un juego de la comunidad (c-<nombre>) no está en el catálogo, pero se da de baja igual.
  if (command.kind === "add" && !command.force && !getGame(command.id) && !communitySlug(command.id)) {
    console.error(`${command.id} no está en el catálogo. Si igual hay que darlo de baja, agregá --force.`);
    process.exit(2);
  }
  await change(command, token);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
