import { listingText, type Listing } from "@/lib/studio/listing";
import { encodePack, listText, sha256, type SourceFile } from "@/lib/studio/pack";
import { withShim } from "@/lib/studio/prepare";
import { EMPTY_REGISTRY, findEntry, parseRegistry, reviewCode, type Registry } from "@/lib/studio/registry";
import { RULES_VERSION } from "@/lib/studio/rules-version";
import type { ServiceDeps } from "@/lib/studio/service";
import type { StudioStore } from "@/lib/studio/store";
import type { Release } from "@/lib/stellar/studio";

/** Un store y un contrato en memoria, y un juego chico para probar con ellos. */

export const text = (value: string) => new TextEncoder().encode(value);
export const ANA = `G${"A".repeat(54)}B`;
export const BETO = `C${"B".repeat(54)}A`;
export const KEY = "0123456789abcdef0123456789abcdef";

/** Un WebP de mentira: la cabecera alcanza para el chequeo. */
export const WEBP = new Uint8Array([...text("RIFF"), 4, 0, 0, 0, ...text("WEBP"), 1, 2, 3, 4]);

export const GAME: SourceFile[] = [
  { path: "index.html", bytes: withShim(text('<!doctype html><html><head><title>x</title></head><body><script src="js/main.js"></script></body></html>')) },
  { path: "js/main.js", bytes: text("document.title = 'hola';") },
];

export async function listing(over: Partial<Listing> = {}): Promise<Listing> {
  return {
    format: 1,
    slug: "estrellas",
    title: "Estrellas",
    text: { es: { tagline: "Juntá estrellas.", description: "Un juego de juntar estrellas.", controls: "Flechas." } },
    genres: ["Arcade"],
    players: "one",
    orientation: "any",
    touch: "yes",
    author: "Ana",
    authorUrl: null,
    license: "MIT",
    repoUrl: null,
    credits: null,
    images: [{ sha256: await sha256(WEBP), bytes: WEBP.length, type: "image/webp" }],
    video: null,
    rules: RULES_VERSION,
    key: await sha256(KEY),
    ...over,
  };
}

export type Made = { meta: string; bytes: Uint8Array; build: string; metaHash: string; list: string; listing: Listing };

export async function game(over: Partial<Listing> = {}, files: SourceFile[] = GAME): Promise<Made> {
  const made = await listing(over);
  const meta = listingText(made);
  const { bytes, list } = await encodePack({ meta, files, media: [WEBP] });
  return { meta, bytes, build: await sha256(list), metaHash: await sha256(meta), list, listing: made };
}

export const listOf = async (files: SourceFile[]) => listText(await Promise.all(files.map(async (f) => ({ path: f.path, sha256: await sha256(f.bytes) }))));

const streamOf = (bytes: Uint8Array) => new Blob([bytes as Uint8Array<ArrayBuffer>]).stream();

export function memoryStore(start: Partial<Registry> = {}) {
  let saved = JSON.stringify({ ...EMPTY_REGISTRY, uploads: true, ...start });
  let version = 0;
  const packs = new Map<string, Uint8Array>();
  const writes: string[] = [];
  const store: StudioStore = {
    read: async () => ({ registry: parseRegistry(JSON.parse(saved)), etag: String(version) }),
    write: async (registry, etag) => {
      if (etag !== String(version)) return false;
      saved = JSON.stringify(registry);
      writes.push(saved);
      version++;
      return true;
    },
    ticket: async (pack, bytes) => ({ kind: "blob", pathname: pack, token: `permiso:${pack}:${bytes}` }),
    range: async (pack, from, length) => {
      const data = packs.get(pack);
      return data ? streamOf(data.subarray(from, from + length)) : null;
    },
    whole: async (pack, max) => {
      const data = packs.get(pack);
      if (data && data.length > max) throw new Error("too_big");
      return data ?? null;
    },
    remove: async (gone) => gone.forEach((pack) => packs.delete(pack)),
  };
  return { store, packs, writes, registry: () => parseRegistry(JSON.parse(saved)), raw: () => saved };
}

export function memoryChain() {
  const releases = new Map<string, Release>();
  return {
    releases,
    release: async (slug: string) => releases.get(slug) ?? null,
    publish(author: string, slug: string, build: string, meta: string) {
      const last = releases.get(slug);
      if (last && last.author !== author) throw new Error("NotYourSlug");
      releases.set(slug, { slug, author, build, meta, version: (last?.version ?? 0) + 1, ledger: 1, retired: false });
    },
    retire(slug: string) {
      releases.set(slug, { ...releases.get(slug)!, retired: true });
    },
  };
}

export function world(start: Partial<Registry> = {}) {
  const memory = memoryStore(start);
  const chain = memoryChain();
  let now = new Date("2026-12-28T12:00:00Z");
  let salts = 0;
  const deps: ServiceDeps = {
    store: memory.store,
    release: chain.release,
    confirmTx: async (hash) => hash,
    known: async () => memory.registry(),
    peek: async () => memory.registry(),
    now: () => now,
    salt: () => String(++salts).padStart(16, "0"),
  };
  /** Dónde tiene que subir su paquete la candidata, y el código con que se decide. */
  const candidate = (slug: string) => findEntry(memory.registry(), slug)!.candidate!;
  return { ...memory, chain, deps, packOf: (slug: string) => candidate(slug).pack, codeOf: (slug: string) => reviewCode(candidate(slug)), wait: (ms: number) => (now = new Date(now.getTime() + ms)), now: () => now };
}
