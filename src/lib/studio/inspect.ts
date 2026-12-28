import { games } from "@/lib/games/catalog";
import { normalize } from "@/lib/games/labels";
import { mediaOf, sniffMedia, type Listing } from "./listing";
import { PackError, type OpenedPack } from "./pack";
import { extensionOf } from "./paths";
import type { Note } from "./registry";

/**
 * El chequeo automático de un paquete ya abierto (ver pack.ts, que comprueba
 * huellas, rutas, tipos y tamaños). Acá hay dos cosas distintas:
 *
 *  - Lo que se rechaza sin más: un programa disfrazado de dato, o una imagen que
 *    no es una imagen.
 *  - Lo que se anota para quien revisa. Que un juego nombre una wallet o un sitio
 *    de afuera no prueba nada, y que no lo nombre tampoco: el que quiere
 *    esconderlo, puede. Lo que impide el daño es el sandbox (serve.ts), y lo que
 *    decide es una persona. Por eso estas notas nunca rechazan ni aprueban.
 */

const TEXT = new Set(["html", "htm", "js", "mjs", "css", "json", "svg", "xml", "txt"]);

/** Programas de Windows, Linux y macOS por sus primeros bytes, se llamen como se llamen. */
export function isExecutable(bytes: Uint8Array): boolean {
  const u32 = (at: number) => (bytes[at] | (bytes[at + 1] << 8) | (bytes[at + 2] << 16) | (bytes[at + 3] << 24)) >>> 0;
  if (bytes.length < 64) return false;
  if (u32(0) === 0x464c457f) return true;
  if ([0xfeedface, 0xfeedfacf, 0xcefaedfe, 0xcffaedfe].includes(u32(0))) return true;
  const pe = u32(0x3c);
  return bytes[0] === 0x4d && bytes[1] === 0x5a && pe + 4 <= bytes.length && u32(pe) === 0x00004550;
}

const PATTERNS: readonly [Exclude<Note["code"], "external_hosts" | "similar_name" | "no_shim">, RegExp][] = [
  ["mining", /coinhive|coin-?hive|cryptonight|coinimp|webminepool|minero\.cc|stratum\+tcp/i],
  ["wallet", /window\.ethereum|freighter|albedo\.link|walletconnect|seed ?phrase|frase semilla|secret ?key/i],
  ["payments", /paypal\.com|checkout\.stripe|mercadopago|PaymentRequest\s*\(/i],
  ["ads", /googlesyndication|doubleclick|adsbygoogle|adsterra|popads|gamedistribution|google-analytics|googletagmanager/i],
  ["password", /type\s*=\s*["']?password/i],
  ["webrtc", /RTCPeerConnection/],
  ["threads", /SharedArrayBuffer/],
  ["indexeddb", /indexedDB\b/],
];

/** Sitios que no dicen nada: espacios de nombres y licencias que cualquier build arrastra. */
const HARMLESS = /(^|\.)(w3\.org|github\.com|githubusercontent\.com|mozilla\.org|apache\.org|opensource\.org|creativecommons\.org|gnu\.org|npmjs\.com|example\.com|localhost)$/;

export function hostsIn(text: string): string[] {
  const hosts = new Set<string>();
  for (const [, host] of text.matchAll(/(?:https?|wss?):\/\/([a-z0-9.-]{3,80})/gi)) {
    const clean = host.toLowerCase().replace(/\.+$/, "");
    if (clean.includes(".") && !HARMLESS.test(clean)) hosts.add(clean);
  }
  return [...hosts];
}

/** El juego del catálogo que se llama igual, o casi. */
function similarGame(title: string): string | null {
  const plain = (text: string) => normalize(text).replace(/[^a-z0-9]/g, "");
  const mine = plain(title);
  return games.find((g) => mine.length >= 3 && plain(g.title) === mine)?.title ?? null;
}

/** Revisa el paquete. Tira PackError si no se puede aceptar; si no, devuelve lo que hay que mirar. */
export function inspectPack(pack: OpenedPack & { media: { offset: number; bytes: number }[] }, listing: Listing): Note[] {
  for (const file of pack.files) if (isExecutable(pack.read(file))) throw new PackError("bad_type", file.path);
  mediaOf(listing).forEach((ref, i) => {
    if (sniffMedia(pack.read({ offset: pack.media[i].offset, size: ref.bytes })) !== ref.type) throw new PackError("bad_type", "imagen de la ficha");
  });

  const notes: Note[] = [];
  const hosts = new Set<string>();
  const where = new Map<Note["code"], string>();
  const decoder = new TextDecoder("utf-8");
  for (const file of pack.files) {
    if (!TEXT.has(extensionOf(file.path))) continue;
    const text = decoder.decode(pack.read(file));
    for (const host of hostsIn(text)) hosts.add(host);
    for (const [code, pattern] of PATTERNS) if (!where.has(code) && pattern.test(text)) where.set(code, file.path);
    if (file.path === "index.html" && !text.includes("/sdk/hosted-shim.js")) where.set("no_shim", file.path);
  }
  if (hosts.size > 0) notes.push({ code: "external_hosts", detail: [...hosts].sort().slice(0, 20).join(", ") });
  for (const [code, detail] of where) notes.push({ code, detail });
  const similar = similarGame(listing.title);
  if (similar) notes.push({ code: "similar_name", detail: similar });
  return notes;
}
