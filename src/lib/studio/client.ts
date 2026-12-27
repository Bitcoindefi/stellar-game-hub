"use client";

import type { ArcadeErrorCode, Signer } from "@/lib/stellar/arcade";
import { ArcadeError } from "@/lib/stellar/arcade";
import { getStudio } from "@/lib/stellar/studio";
import { listingText, type Listing } from "./listing";
import { encodePack, sha256, type SourceFile } from "./pack";
import { StudioError, type StudioErrorCode } from "./registry";
import type { GameStatus } from "./service";
import type { Ticket } from "./store";

/** Lo que hace la página del autor contra el hub y el contrato. */

async function post<T>(action: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/studio/${action}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  } catch (e) {
    throw new StudioError("network", String(e));
  }
  const data = (await res.json().catch(() => ({}))) as T & { error?: StudioErrorCode; detail?: string };
  if (!res.ok) throw new StudioError(data.error ?? "network", data.detail);
  return data;
}

/* La clave de cada juego: abre el enlace privado. Queda en este navegador y en el enlace que copia el autor. */
const KEYS = "sgh:studio:v1";

export function savedKeys(): Record<string, string> {
  try {
    const raw = JSON.parse(localStorage.getItem(KEYS) ?? "{}") as unknown;
    return raw && typeof raw === "object" ? Object.fromEntries(Object.entries(raw).filter((e): e is [string, string] => /^[0-9a-f]{32}$/.test(String(e[1])))) : {};
  } catch {
    return {};
  }
}

export function saveKey(slug: string, key: string) {
  try {
    localStorage.setItem(KEYS, JSON.stringify({ ...savedKeys(), [slug]: key }));
  } catch {
    // Sin storage queda el enlace que se muestra al terminar.
  }
}

export const newKey = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
/** Va después del numeral: no viaja a ningún servidor al abrirlo. */
export const previewPath = (slug: string, key: string) => `/estudio/ver#${slug}.${key}`;

export const loadStatus = (author: string | null, keys: Record<string, string>) => post<{ open: boolean; games: GameStatus[] }>("status", { author, keys });
export const reportGame = (slug: string, reason: string) => post("report", { slug, reason });

async function putPack(ticket: Ticket, bytes: Uint8Array, onProgress: (fraction: number) => void) {
  const body = new Blob([bytes as Uint8Array<ArrayBuffer>], { type: "application/octet-stream" });
  if (ticket.kind === "local") {
    const res = await fetch(ticket.url, { method: "PUT", body });
    // Un reintento encuentra el archivo ya subido: sirve igual.
    if (!res.ok && res.status !== 409) throw new StudioError("network");
    onProgress(1);
    return;
  }
  const { put } = await import("@vercel/blob/client");
  try {
    await put(ticket.pathname, body, {
      access: "private",
      token: ticket.token,
      contentType: "application/octet-stream",
      onUploadProgress: ({ percentage }) => onProgress(percentage / 100),
    });
  } catch (e) {
    if (!/already exists/i.test(String(e))) throw new StudioError("network", String(e));
  }
}

export type SendStep = "packing" | "signing" | "confirming" | "uploading" | "checking";

/** Lo que ya se firmó, para que un reintento no pida otra firma. */
export type Signed = { meta: string; build: string; tx: string };

/**
 * El camino entero: arma el paquete, pide una firma, lo sube y espera el chequeo.
 * `signed`: si un intento anterior ya firmó exactamente esto, sigue desde ahí.
 */
export async function publishGame(
  input: { listing: Listing; key: string; files: SourceFile[]; media: Uint8Array[]; signer: Signer; signed: Signed | null },
  on: { step(step: SendStep): void; progress(fraction: number): void; signed(signed: Signed): void },
): Promise<GameStatus> {
  on.step("packing");
  const meta = listingText(input.listing);
  const pack = await encodePack({ meta, files: input.files, media: input.media });
  const build = await sha256(pack.list);
  const { slug } = input.listing;
  const studio = await getStudio();
  if (!studio) throw new StudioError("off");

  let { signed } = input;
  if (signed?.meta !== meta || signed.build !== build) {
    const prepared = await studio.prepare(input.signer, { fn: "publish", slug, build, meta: await sha256(meta) });
    // Antes de pedir la firma: la clave tiene que sobrevivir aunque se corte todo después.
    saveKey(slug, input.key);
    on.step("signing");
    const { hash } = await prepared.send(() => on.step("confirming"));
    signed = { meta, build, tx: hash };
    on.signed(signed);
  }

  on.step("uploading");
  const { ticket } = await post<{ ticket: Ticket | null }>("upload", { meta, key: input.key, bytes: pack.bytes.length });
  if (ticket) await putPack(ticket, pack.bytes, on.progress);
  on.step("checking");
  return post<GameStatus>("submit", { slug, key: input.key, tx: signed.tx });
}

/** Lo retira: una firma en el contrato, y el hub lo lee de ahí. */
export async function retireOwnGame(signer: Signer, slug: string, already: boolean): Promise<void> {
  const studio = await getStudio();
  if (!studio) throw new StudioError("off");
  if (!already) await (await studio.prepare(signer, { fn: "retire", slug })).send(() => {});
  await post("retire", { slug });
}

/** El código de un error, venga del contrato, de la wallet o del hub. Su texto está en el diccionario. */
export function studioErrorCode(e: unknown): StudioErrorCode | ArcadeErrorCode {
  if (e instanceof StudioError || e instanceof ArcadeError) return e.code;
  console.info(e);
  return "network";
}
