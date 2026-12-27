"use client";

import { LIMITS } from "./limits";
import type { ListingMedia } from "./listing";
import { PackError, sha256, type SourceFile } from "./pack";
import { isJunk } from "./paths";
import { unzip } from "./zip";

/** Lo que se hace en el navegador del autor antes de firmar: leer lo que soltó y preparar las imágenes. */

const bytesOf = async (file: Blob) => new Uint8Array(await file.arrayBuffer());

/** El doble del tope: un ZIP o una carpeta más grande ni se lee. */
const MAX_READ = LIMITS.buildBytes * 2;

async function readAll(files: { path: string; file: File }[]): Promise<SourceFile[]> {
  const useful = files.filter((f) => !isJunk(f.path));
  if (useful.length > LIMITS.files * 4) throw new PackError("too_many", String(useful.length));
  if (useful.reduce((n, f) => n + f.file.size, 0) > MAX_READ) throw new PackError("build_too_big");
  const out: SourceFile[] = [];
  for (const { path, file } of useful) out.push({ path, bytes: await bytesOf(file) });
  return out;
}

/** Un ZIP suelto se abre; cualquier otra cosa se toma tal cual. */
async function openZipIfAlone(files: { path: string; file: File }[]): Promise<SourceFile[]> {
  if (files.length === 1 && /\.zip$/i.test(files[0].path)) {
    if (files[0].file.size > MAX_READ) throw new PackError("build_too_big");
    return unzip(await bytesOf(files[0].file));
  }
  return readAll(files);
}

type Tree = { isFile: boolean; isDirectory: boolean; fullPath: string; file?: (ok: (f: File) => void, no: (e: unknown) => void) => void; createReader?: () => { readEntries: (ok: (e: Tree[]) => void, no: (e: unknown) => void) => void } };

async function walk(entry: Tree, out: { path: string; file: File }[]): Promise<void> {
  if (out.length > LIMITS.files * 4) throw new PackError("too_many", String(out.length));
  if (entry.isFile) {
    out.push({ path: entry.fullPath.replace(/^\//, ""), file: await new Promise<File>((ok, no) => entry.file!(ok, no)) });
    return;
  }
  if (!entry.isDirectory || isJunk(`${entry.fullPath.replace(/^\//, "")}/x`)) return;
  const reader = entry.createReader!();
  // readEntries entrega de a cien: se pide hasta que no quede nada.
  for (;;) {
    const page = await new Promise<Tree[]>((ok, no) => reader.readEntries(ok, no));
    if (page.length === 0) return;
    for (const child of page) await walk(child, out);
  }
}

/** Lo que se soltó en la página: una carpeta, un ZIP, un HTML o varios archivos. */
export async function readDrop(transfer: DataTransfer): Promise<SourceFile[]> {
  // Los items se vacían apenas termina el evento: hay que tomarlos todos antes de esperar nada.
  const trees = Array.from(transfer.items).flatMap((item) => (item.webkitGetAsEntry?.() as Tree | null) ?? []);
  if (trees.length === 0) return readPicked(transfer.files);
  const files: { path: string; file: File }[] = [];
  for (const tree of trees) await walk(tree, files);
  return openZipIfAlone(files);
}

/** Lo que se eligió con el botón. Una carpeta trae la ruta de cada archivo en webkitRelativePath. */
export const readPicked = (list: Iterable<File>) => openZipIfAlone(Array.from(list, (file) => ({ path: file.webkitRelativePath || file.name, file })));

export type PreparedMedia<T extends string = string> = { bytes: Uint8Array; media: ListingMedia<T>; url: string };

const canvasBlob = (canvas: HTMLCanvasElement, type: string, quality: number) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

/**
 * Una imagen de la ficha, a 1280 px como mucho y vuelta a dibujar: pesa poco, y
 * no se lleva lo que la cámara o el editor le hayan anotado (lugar, equipo).
 */
export async function prepareImage(file: Blob): Promise<PreparedMedia<"image/webp" | "image/jpeg">> {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new PackError("bad_type", file instanceof File ? file.name : "imagen");
  });
  const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  // Safari no escribe WebP: toBlob le devuelve otra cosa, y ahí va JPEG.
  for (const [type, quality] of [["image/webp", 0.85], ["image/webp", 0.6], ["image/jpeg", 0.85], ["image/jpeg", 0.6]] as const) {
    const blob = await canvasBlob(canvas, type, quality);
    if (!blob || blob.type !== type || blob.size > LIMITS.imageBytes) continue;
    const bytes = await bytesOf(blob);
    return { bytes, media: { sha256: await sha256(bytes), bytes: bytes.length, type }, url: URL.createObjectURL(blob) };
  }
  throw new PackError("media_too_big", file instanceof File ? file.name : undefined);
}

export async function prepareVideo(file: File): Promise<PreparedMedia<"video/mp4" | "video/webm">> {
  if (file.type !== "video/mp4" && file.type !== "video/webm") throw new PackError("bad_type", file.name);
  if (file.size > LIMITS.videoBytes) throw new PackError("media_too_big", file.name);
  const bytes = await bytesOf(file);
  return { bytes, media: { sha256: await sha256(bytes), bytes: bytes.length, type: file.type }, url: URL.createObjectURL(file) };
}
