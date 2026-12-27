import { LIMITS } from "./limits";
import { PackError } from "./pack";
import { isJunk } from "./paths";

/**
 * Abre un ZIP en el navegador del autor, con lo que trae el navegador
 * (DecompressionStream). El servidor nunca abre uno: le llega el paquete ya
 * armado (pack.ts), sin compresión.
 *
 * Los tamaños que dice un ZIP pueden ser mentira, así que el tope se mide sobre
 * lo que va saliendo y se corta ahí. Los ZIP con contraseña, partidos o de más
 * de 4 GB no se abren.
 */
export type ZipEntry = { path: string; bytes: Uint8Array };

const END = 0x06054b50;
const CENTRAL = 0x02014b50;
const LOCAL = 0x04034b50;

async function inflate(data: Uint8Array, max: number, path: string): Promise<Uint8Array> {
  const reader = new Blob([data as Uint8Array<ArrayBuffer>]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read().catch(() => {
      throw new PackError("malformed", path);
    });
    if (done) break;
    total += value.length;
    if (total > max) {
      await reader.cancel().catch(() => {});
      throw new PackError("file_too_big", path);
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let at = 0;
  for (const chunk of chunks) {
    out.set(chunk, at);
    at += chunk.length;
  }
  return out;
}

export async function unzip(data: Uint8Array): Promise<ZipEntry[]> {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const broken = (detail: string): never => {
    throw new PackError("malformed", detail);
  };
  // El final del ZIP: en los últimos 22 bytes, o antes si lleva un comentario.
  let end = data.length - 22;
  while (end >= 0 && end > data.length - 22 - 65_536 && view.getUint32(end, true) !== END) end--;
  if (end < 0 || view.getUint32(end, true) !== END) broken("zip");
  const count = view.getUint16(end + 10, true);
  let at = view.getUint32(end + 16, true);
  if (count === 0xffff || at === 0xffffffff) broken("zip64");

  const entries: ZipEntry[] = [];
  let left: number = LIMITS.buildBytes;
  for (let i = 0; i < count; i++) {
    if (at + 46 > data.length || view.getUint32(at, true) !== CENTRAL) broken("zip");
    const flags = view.getUint16(at + 8, true);
    const method = view.getUint16(at + 10, true);
    const packed = view.getUint32(at + 20, true);
    const nameLength = view.getUint16(at + 28, true);
    const local = view.getUint32(at + 42, true);
    const path = new TextDecoder("utf-8").decode(data.subarray(at + 46, at + 46 + nameLength)).replaceAll("\\", "/");
    at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
    if (path.endsWith("/") || isJunk(path)) continue;
    if (flags & 1) broken("zip con contraseña");
    if (method !== 0 && method !== 8) broken(path);
    if (local + 30 > data.length || view.getUint32(local, true) !== LOCAL) broken(path);
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    if (start + packed > data.length) broken(path);
    const body = data.subarray(start, start + packed);
    const bytes = method === 8 ? await inflate(body, Math.min(LIMITS.fileBytes, left), path) : body;
    left -= bytes.length;
    if (left < 0) throw new PackError("build_too_big");
    entries.push({ path, bytes });
    if (entries.length > LIMITS.files) throw new PackError("too_many", String(count));
  }
  return entries;
}
