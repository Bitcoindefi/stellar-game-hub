import { LIMITS, PACK_BYTES } from "./limits";
import { contentTypeOf, safePath } from "./paths";

/**
 * El paquete de un juego: un solo archivo con el build, la ficha y sus
 * imágenes. Lo arma el navegador del autor y lo abre el servidor.
 *
 * Qué se firma. La huella del build es el SHA-256 de su lista, y la lista tiene
 * el formato de `sha256sum`, ordenada por ruta:
 *
 *   <sha256 de index.html>  index.html
 *   <sha256 de js/main.js>  js/main.js
 *
 * Así cualquiera la puede rehacer con las herramientas de siempre, sin código
 * del hub (ver docs/community-games.md). La huella de la ficha es el SHA-256 de
 * su texto exacto.
 *
 * El formato del archivo, sin compresión (nada que se pueda inflar al abrirlo):
 *
 *   "SGHPACK1" | largo del índice (4 bytes) | índice en JSON | archivos | imágenes y video
 *
 * El índice lleva la ficha, la lista y los tamaños. Las posiciones salen de
 * sumar tamaños, así que no hay ninguna que se pueda inventar.
 */

const MAGIC = "SGHPACK1";
export const PREFIX_BYTES = MAGIC.length + 4;
const HEAD_BYTES = 512 * 1024;

const encoder = new TextEncoder();
const utf8 = new TextDecoder("utf-8", { fatal: true });

export type PackErrorCode =
  | "malformed"
  | "no_index"
  | "too_many"
  | "build_too_big"
  | "file_too_big"
  | "media_too_big"
  | "bad_path"
  | "bad_type"
  | "duplicate"
  | "hash_mismatch";

export class PackError extends Error {
  constructor(
    public readonly code: PackErrorCode,
    /** El archivo que falla. */
    public readonly detail?: string,
  ) {
    super(detail ? `${code}: ${detail}` : code);
    this.name = "PackError";
  }
}

export type SourceFile = { path: string; bytes: Uint8Array };
export type Listed = { path: string; sha256: string };
/** Dónde está cada archivo adentro del paquete. */
export type Placed = Listed & { size: number; offset: number };
export type MediaRef = { sha256: string; bytes: number };

export async function sha256(data: Uint8Array | string): Promise<string> {
  const bytes = typeof data === "string" ? encoder.encode(data) : data;
  const digest = await crypto.subtle.digest("SHA-256", bytes as Uint8Array<ArrayBuffer>);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** El orden de `LC_ALL=C sort`: byte a byte, no el alfabético de cada idioma. */
export function byBytes(a: string, b: string): number {
  const [x, y] = [encoder.encode(a), encoder.encode(b)];
  for (let i = 0; i < Math.min(x.length, y.length); i++) if (x[i] !== y[i]) return x[i] - y[i];
  return x.length - y.length;
}

/** La lista que se firma, igual a la que escribe `sha256sum`. */
export function listText(files: readonly Listed[]): string {
  return [...files]
    .sort((a, b) => byBytes(a.path, b.path))
    .map((f) => `${f.sha256}  ${f.path}\n`)
    .join("");
}

/** Lee una lista. Sólo acepta la forma exacta que escribe `listText`. */
export function parseList(text: string): Listed[] {
  const files: Listed[] = [];
  for (const line of text.split("\n").slice(0, -1)) {
    const match = /^([0-9a-f]{64}) {2}(.+)$/.exec(line);
    if (!match) throw new PackError("malformed", "lista");
    if (safePath(match[2]) === null) throw new PackError("bad_path", match[2].slice(0, 200));
    files.push({ sha256: match[1], path: match[2] });
  }
  if (new Set(files.map((f) => f.path)).size !== files.length) throw new PackError("duplicate");
  if (listText(files) !== text) throw new PackError("malformed", "la lista no está en orden");
  return files;
}

/** Los topes y los tipos, sin mirar todavía el contenido. */
export function checkFiles(files: readonly { path: string; size: number }[]): void {
  if (files.length > LIMITS.files) throw new PackError("too_many", String(files.length));
  const seen = new Set<string>();
  let total = 0;
  for (const { path, size } of files) {
    if (safePath(path) === null) throw new PackError("bad_path", path.slice(0, 200));
    if (contentTypeOf(path) === null) throw new PackError("bad_type", path);
    if (seen.has(path)) throw new PackError("duplicate", path);
    seen.add(path);
    if (size > LIMITS.fileBytes) throw new PackError("file_too_big", path);
    total += size;
  }
  if (total > LIMITS.buildBytes) throw new PackError("build_too_big", String(total));
  if (!seen.has("index.html")) throw new PackError("no_index");
}

/** Arma el paquete. `media` va en el orden en que lo nombra la ficha. */
export async function encodePack(input: { meta: string; files: readonly SourceFile[]; media: readonly Uint8Array[] }): Promise<{ bytes: Uint8Array; list: string }> {
  checkFiles(input.files.map((f) => ({ path: f.path, size: f.bytes.length })));
  const files = [...input.files].sort((a, b) => byBytes(a.path, b.path));
  const list = listText(await Promise.all(files.map(async (f) => ({ path: f.path, sha256: await sha256(f.bytes) }))));
  const head = encoder.encode(JSON.stringify({ meta: input.meta, list, sizes: files.map((f) => f.bytes.length) }));
  const parts = [...files.map((f) => f.bytes), ...input.media];
  const bytes = new Uint8Array(PREFIX_BYTES + head.length + parts.reduce((n, p) => n + p.length, 0));
  bytes.set(encoder.encode(MAGIC));
  new DataView(bytes.buffer).setUint32(MAGIC.length, head.length);
  bytes.set(head, PREFIX_BYTES);
  let at = PREFIX_BYTES + head.length;
  for (const part of parts) {
    bytes.set(part, at);
    at += part.length;
  }
  return { bytes, list };
}

/** El largo del índice, a partir de los primeros bytes del paquete. */
export function headLength(prefix: Uint8Array): number {
  if (prefix.length < PREFIX_BYTES || new TextDecoder("latin1").decode(prefix.subarray(0, MAGIC.length)) !== MAGIC) throw new PackError("malformed", "no es un paquete");
  const length = new DataView(prefix.buffer, prefix.byteOffset, prefix.byteLength).getUint32(MAGIC.length);
  if (length === 0 || length > HEAD_BYTES) throw new PackError("malformed", "índice");
  return length;
}

export type PackIndex = {
  /** El texto exacto de la ficha, como se firmó. */
  meta: string;
  list: string;
  files: Placed[];
  /** Dónde empiezan las imágenes y el video. */
  mediaOffset: number;
};

/** Lee el índice y ubica cada archivo. No comprueba los contenidos: eso lo hace `openPack`. */
export function readIndex(bytes: Uint8Array): PackIndex {
  const length = headLength(bytes);
  if (bytes.length < PREFIX_BYTES + length) throw new PackError("malformed", "índice cortado");
  let head: unknown;
  try {
    head = JSON.parse(utf8.decode(bytes.subarray(PREFIX_BYTES, PREFIX_BYTES + length)));
  } catch {
    throw new PackError("malformed", "índice");
  }
  const { meta, list, sizes } = (head && typeof head === "object" ? head : {}) as Record<string, unknown>;
  if (typeof meta !== "string" || typeof list !== "string" || !Array.isArray(sizes)) throw new PackError("malformed", "índice");
  const listed = parseList(list);
  if (sizes.length !== listed.length || !sizes.every((n) => Number.isSafeInteger(n) && n >= 0)) throw new PackError("malformed", "tamaños");
  let offset = PREFIX_BYTES + length;
  const files = listed.map((file, i) => {
    const placed = { ...file, size: sizes[i] as number, offset };
    offset += placed.size;
    return placed;
  });
  checkFiles(files);
  return { meta, list, files, mediaOffset: offset };
}

export type OpenedPack = PackIndex & {
  /** La huella del build y la de la ficha, calculadas acá. */
  build: string;
  metaHash: string;
  read(file: { offset: number; size: number }): Uint8Array;
};

/**
 * Abre un paquete y comprueba todo: cada archivo contra su huella, cada imagen
 * contra la que dice la ficha, y que no sobre ni falte un byte. Nada de lo que
 * venga escrito en el paquete se cree sin recalcularlo.
 */
export async function openPack(bytes: Uint8Array, mediaOf: (meta: string) => readonly MediaRef[]): Promise<OpenedPack & { media: (MediaRef & { offset: number })[] }> {
  if (bytes.length > PACK_BYTES) throw new PackError("build_too_big", String(bytes.length));
  const index = readIndex(bytes);
  const read = ({ offset, size }: { offset: number; size: number }) => bytes.subarray(offset, offset + size);

  let offset = index.mediaOffset;
  const media = mediaOf(index.meta).map((ref) => {
    const placed = { ...ref, offset };
    offset += ref.bytes;
    return placed;
  });
  if (media.reduce((n, m) => n + m.bytes, 0) > LIMITS.mediaBytes) throw new PackError("media_too_big");
  if (offset !== bytes.length) throw new PackError("malformed", "el largo no coincide");

  for (const file of index.files) if ((await sha256(read(file))) !== file.sha256) throw new PackError("hash_mismatch", file.path);
  for (const ref of media) if ((await sha256(read({ offset: ref.offset, size: ref.bytes }))) !== ref.sha256) throw new PackError("hash_mismatch", "imagen de la ficha");
  return { ...index, media, build: await sha256(index.list), metaHash: await sha256(index.meta), read };
}
