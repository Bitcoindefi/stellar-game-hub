import { GENRES } from "@/lib/games/i18n";
import { LOCALES, type Locale } from "@/lib/i18n/config";
import { LIMITS } from "./limits";

/**
 * La ficha que escribe el autor. Lo que se firma es su texto JSON exacto, y hay
 * una sola forma de escribir cada ficha: `listingText(parseListing(texto))` tiene
 * que dar el mismo texto. Así no se puede firmar un campo que el hub no muestra,
 * ni esconder algo en uno que no conoce.
 *
 * Acá no se arregla nada en silencio: lo que no cumple se rechaza. La limpieza
 * (`cleanLine`, `cleanText`) la hace el formulario mientras se escribe, a la
 * vista del autor.
 */

/** Los géneros que puede elegir. Los de Web3 no: un juego de la comunidad no toca ninguna cadena. */
export const STUDIO_GENRES = GENRES.filter((g) => g !== "ZK" && g !== "Coleccionables");

export const PLAYERS = ["one", "local", "turns"] as const;
export const LICENSES = ["Propietaria", "MIT", "GPL-3.0-or-later", "CC-BY-4.0", "CC-BY-SA-4.0", "CC-BY-NC-4.0", "CC0-1.0", "Dominio público"] as const;
const ORIENTATIONS = ["any", "landscape", "portrait"] as const;
const TOUCH = ["yes", "partial", "no"] as const;
export const IMAGE_TYPES = ["image/webp", "image/png", "image/jpeg"] as const;
export const VIDEO_TYPES = ["video/mp4", "video/webm"] as const;

export const TEXT_LIMITS = { title: 60, tagline: 120, description: 1200, controls: 300, author: 40, credits: 600, url: 200 } as const;

export type ListingText = { tagline: string; description: string; controls: string };
export type ListingMedia<T extends string = string> = { sha256: string; bytes: number; type: T };

export type Listing = {
  format: 1;
  slug: string;
  title: string;
  /** Al menos un idioma. Si falta el otro, se muestra el que hay. */
  text: Partial<Record<Locale, ListingText>>;
  genres: string[];
  players: (typeof PLAYERS)[number];
  orientation: (typeof ORIENTATIONS)[number];
  touch: (typeof TOUCH)[number];
  author: string;
  authorUrl: string | null;
  license: (typeof LICENSES)[number];
  repoUrl: string | null;
  /** De dónde salen los gráficos, la música o el código de otros. */
  credits: string | null;
  /** La primera es la portada. */
  images: ListingMedia<(typeof IMAGE_TYPES)[number]>[];
  video: ListingMedia<(typeof VIDEO_TYPES)[number]> | null;
  /** La versión de las reglas que aceptó al firmar. */
  rules: string;
  /** SHA-256 de la clave privada con la que el autor sube el paquete y ve su juego antes de que se publique. */
  key: string;
};

export type ListingField = keyof Listing | "tagline" | "description" | "controls" | "file";

export class ListingError extends Error {
  constructor(public readonly field: ListingField) {
    super(`ficha: ${field}`);
    this.name = "ListingError";
  }
}

const HEX_64 = /^[0-9a-f]{64}$/;
const SLUG = /^[a-z0-9](?:[a-z0-9-]{1,38})[a-z0-9]$/;

/** La misma regla que el contrato: 3 a 40 letras minúsculas, números y guiones, sin guion en las puntas. */
export const isSlug = (value: unknown): value is string => typeof value === "string" && SLUG.test(value);
export const isHash = (value: unknown): value is string => typeof value === "string" && HEX_64.test(value);

/** Una dirección a partir del título: "Ñandú: la fuga" -> "nandu-la-fuga". */
export function slugFrom(title: string): string {
  return title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 40)
    .replace(/^-+|-+$/g, "");
}

/*
 * Caracteres que no se ven o que dan vuelta el texto: con ellos un nombre puede
 * mostrarse distinto de lo que es.
 */
const INVISIBLE = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180b-\u180e\u200b-\u200f\u2028-\u202e\u2060-\u206f\u3164\ufe00-\ufe0e\ufeff\uffa0\ufff0-\ufffb]/g;

/** Un renglón, sin caracteres invisibles ni espacios de más. */
export const cleanLine = (text: string) => text.replace(INVISIBLE, "").normalize("NFC").replace(/\s+/g, " ").trim();

/** Varios renglones, con una línea en blanco como mucho entre párrafos. */
export const cleanText = (text: string) =>
  text
    .replace(/\r\n?/g, "\n")
    .replace(INVISIBLE, "")
    .normalize("NFC")
    .replace(/[^\S\n]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

/** Un link https común, escrito como lo escribe el navegador. Cualquier otra cosa, null. */
export function cleanUrl(raw: string): string | null {
  try {
    const url = new URL(raw.trim());
    if (url.protocol !== "https:" || url.username || url.password || !url.hostname.includes(".")) return null;
    return url.href.length <= TEXT_LIMITS.url ? url.href : null;
  } catch {
    return null;
  }
}

type Raw = Record<string, unknown>;
const record = (value: unknown): Raw | null => (value && typeof value === "object" && !Array.isArray(value) ? (value as Raw) : null);

/** Valida una ficha. Tira ListingError con el primer campo que no cumple. */
export function checkListing(value: unknown): Listing {
  const raw = record(value);
  if (!raw || raw.format !== 1) throw new ListingError("format");
  const fail = (field: ListingField): never => {
    throw new ListingError(field);
  };
  const line = (field: ListingField, v: unknown, max: number) => (typeof v === "string" && v !== "" && v.length <= max && cleanLine(v) === v ? v : fail(field));
  const text = (field: ListingField, v: unknown, max: number) => (typeof v === "string" && v !== "" && v.length <= max && cleanText(v) === v ? v : fail(field));
  const oneOf = <T extends string>(field: ListingField, v: unknown, list: readonly T[]): T => (list.includes(v as T) ? (v as T) : fail(field));
  const url = (field: ListingField, v: unknown) => (v === null || (typeof v === "string" && cleanUrl(v) === v) ? (v as string | null) : fail(field));
  const media = <T extends string>(field: ListingField, v: unknown, types: readonly T[], max: number): ListingMedia<T> => {
    const item = record(v) ?? fail(field);
    if (!isHash(item.sha256) || !Number.isSafeInteger(item.bytes) || (item.bytes as number) <= 0 || (item.bytes as number) > max) fail(field);
    return { sha256: item.sha256 as string, bytes: item.bytes as number, type: oneOf(field, item.type, types) };
  };

  if (!isSlug(raw.slug)) fail("slug");
  const texts = record(raw.text) ?? fail("text");
  const byLang: Listing["text"] = {};
  for (const lang of LOCALES) {
    if (texts[lang] === undefined) continue;
    const t = record(texts[lang]) ?? fail("text");
    byLang[lang] = {
      tagline: line("tagline", t.tagline, TEXT_LIMITS.tagline),
      description: text("description", t.description, TEXT_LIMITS.description),
      controls: line("controls", t.controls, TEXT_LIMITS.controls),
    };
  }
  if (Object.keys(byLang).length === 0) fail("text");
  if (!Array.isArray(raw.genres) || raw.genres.length < 1 || raw.genres.length > 3 || new Set(raw.genres).size !== raw.genres.length) fail("genres");
  if (!Array.isArray(raw.images) || raw.images.length < 1 || raw.images.length > LIMITS.images) fail("images");

  return {
    format: 1,
    slug: raw.slug as string,
    title: line("title", raw.title, TEXT_LIMITS.title),
    text: byLang,
    genres: (raw.genres as unknown[]).map((g) => oneOf("genres", g, STUDIO_GENRES)),
    players: oneOf("players", raw.players, PLAYERS),
    orientation: oneOf("orientation", raw.orientation, ORIENTATIONS),
    touch: oneOf("touch", raw.touch, TOUCH),
    author: line("author", raw.author, TEXT_LIMITS.author),
    authorUrl: url("authorUrl", raw.authorUrl),
    license: oneOf("license", raw.license, LICENSES),
    repoUrl: url("repoUrl", raw.repoUrl),
    credits: raw.credits === null ? null : text("credits", raw.credits, TEXT_LIMITS.credits),
    images: (raw.images as unknown[]).map((m) => media("images", m, IMAGE_TYPES, LIMITS.imageBytes)),
    video: raw.video === null ? null : media("video", raw.video, VIDEO_TYPES, LIMITS.videoBytes),
    rules: typeof raw.rules === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.rules) ? raw.rules : fail("rules"),
    key: isHash(raw.key) ? raw.key : fail("key"),
  };
}

/** El texto que se firma. */
export const listingText = (listing: Listing) => JSON.stringify(checkListing(listing));

/** Lee el texto de una ficha. Rechaza cualquier otra forma de escribir la misma. */
export function parseListing(text: string): Listing {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new ListingError("format");
  }
  const listing = checkListing(raw);
  if (JSON.stringify(listing) !== text) throw new ListingError("format");
  return listing;
}

/** Las imágenes y el video de una ficha, en el orden en que van adentro del paquete. */
export const mediaOf = (listing: Listing): ListingMedia[] => [...listing.images, ...(listing.video ? [listing.video] : [])];

/** Los textos en un idioma, o en el que haya. */
export function textIn(listing: Listing, lang: Locale): ListingText {
  return listing.text[lang] ?? (Object.values(listing.text)[0] as ListingText);
}

/** El tipo de una imagen o un video según sus primeros bytes, no según su nombre. */
export function sniffMedia(bytes: Uint8Array): string | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  if (ascii(0, 8) === "\u0089PNG\r\n\u001a\n") return "image/png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (ascii(4, 8) === "ftyp") return "video/mp4";
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) return "video/webm";
  return null;
}
