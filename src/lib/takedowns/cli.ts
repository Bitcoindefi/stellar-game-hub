import { isValidGameId } from "./model";

/**
 * Lo que entiende scripts/takedown.ts, separado para poder probarlo:
 *
 *   pnpm takedown list
 *   pnpm takedown add <id> [motivo...] [--force]
 *   pnpm takedown remove <id> [motivo...]
 *   pnpm takedown note <id|-> <nota...>
 *
 * `--force` deja dar de baja un id que no está en el catálogo (por ejemplo,
 * un build que quedó en el origen de juegos después de sacarlo del catálogo).
 * `note` anota un aviso que no terminó en una baja; `-` si no apunta a un
 * juego del hub.
 */
export type TakedownCommand =
  | { kind: "list" }
  | { kind: "add"; id: string; reason?: string; force: boolean }
  | { kind: "remove"; id: string; reason?: string }
  | { kind: "note"; id: string | null; note: string };

export type ParsedArgs = { ok: true; command: TakedownCommand } | { ok: false; error: string };

export const USAGE = [
  "Uso:",
  "  TAKEDOWN_BLOB_TOKEN=... pnpm takedown list",
  '  TAKEDOWN_BLOB_TOKEN=... pnpm takedown add <id> "motivo o número de aviso" [--force]',
  '  TAKEDOWN_BLOB_TOKEN=... pnpm takedown remove <id> ["por qué se levanta"]',
  '  TAKEDOWN_BLOB_TOKEN=... pnpm takedown note <id|-> "aviso #N: qué se hizo"',
].join("\n");

export function parseTakedownArgs(argv: readonly string[]): ParsedArgs {
  const force = argv.includes("--force");
  const [cmd, id, ...rest] = argv.filter((a) => a !== "--force");
  const text = rest.join(" ").trim();
  if (cmd === "list") return id === undefined ? { ok: true, command: { kind: "list" } } : { ok: false, error: "list no lleva argumentos" };
  if (cmd !== "add" && cmd !== "remove" && cmd !== "note") return { ok: false, error: cmd ? `comando desconocido: ${cmd}` : "falta el comando" };
  if (cmd === "note") {
    if (id !== "-" && !isValidGameId(id)) return { ok: false, error: id ? `id inválido: ${id}` : "falta el id del juego (o - si no apunta a uno)" };
    if (!text) return { ok: false, error: "note necesita el texto del aviso" };
    return { ok: true, command: { kind: "note", id: id === "-" ? null : id, note: text } };
  }
  if (!isValidGameId(id)) return { ok: false, error: id ? `id inválido: ${id}` : "falta el id del juego" };
  if (cmd === "remove") return { ok: true, command: { kind: "remove", id, ...(text ? { reason: text } : {}) } };
  return { ok: true, command: { kind: "add", id, force, ...(text ? { reason: text } : {}) } };
}

/**
 * El token con permiso de escritura en el store de Blob del hub. Se pide
 * explícito, en su propia variable: el script nunca toma el
 * `BLOB_READ_WRITE_TOKEN` de un .env por accidente.
 */
export function takedownToken(env: Record<string, string | undefined>): string | null {
  const token = env.TAKEDOWN_BLOB_TOKEN?.trim();
  return token ? token : null;
}
