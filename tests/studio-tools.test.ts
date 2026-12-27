import { afterEach, describe, expect, it, vi } from "vitest";
import type { Release } from "@/lib/stellar/studio";
import { parseStudioArgs } from "@/lib/studio/cli";
import { composeListing, draftFrom, draftManifest, emptyDraft, type Draft } from "@/lib/studio/draft";
import { checkListing, listingText } from "@/lib/studio/listing";
import { RULES } from "@/lib/studio/rules";
import { checkGame } from "@/lib/studio/verify";
import { ANA, BETO, GAME, game, listing, text } from "./studio-fixtures";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("el estudio simulado no se puede prender en producción", () => {
  const load = async (nodeEnv: string, flag: string) => {
    vi.stubEnv("NODE_ENV", nodeEnv);
    vi.stubEnv("NEXT_PUBLIC_SGH_FAKE_ARCADE", flag);
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "");
    vi.resetModules();
    return {
      studio: await import("@/lib/stellar/studio"),
      store: await import("@/lib/studio/store"),
      route: await import("@/app/api/studio/simulated/route"),
    };
  };
  const post = (body: object) => new Request("http://localhost/api/studio/simulated", { method: "POST", body: JSON.stringify(body) });

  it("en producción, con la variable puesta, sigue apagado y la ruta no existe", async () => {
    for (const flag of ["1", "true"]) {
      const { studio, store, route } = await load("production", flag);
      expect(studio.FAKE_STUDIO).toBe(false);
      expect(studio.STUDIO_ON).toBe(studio.STUDIO_ADDRESS !== null && false);
      expect(studio.getStudio()).toBeNull();
      expect(await store.studioStore()).toBeNull();
      expect((await route.POST(post({ op: "publish", author: ANA, slug: "x-x", build: "", meta: "" }))).status).toBe(404);
      expect((await route.PUT(new Request("http://localhost/x?pack=studio/v1/packs/a-b/1-0000000000000000-0000000000000000.pack", { method: "PUT", body: "x" }))).status).toBe(404);
    }
  });

  it("en desarrollo, sólo con la variable", async () => {
    expect((await load("development", "")).studio.FAKE_STUDIO).toBe(false);
    expect((await load("development", "1")).studio.STUDIO_ON).toBe(true);
  });

  it("y nunca escribe en el Blob de verdad, aunque esté el token", async () => {
    const { store } = await load("development", "1");
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "vercel_blob_rw_x_y");
    expect((await (await store.studioStore())!.ticket("studio/v1/packs/a-b/1-0000000000000000-0000000000000000.pack", 1, new Date())).kind).toBe("local");
  });
});

describe("pnpm studio", () => {
  const CODE = `3-${"0123456789abcdef"}-${"fedcba9876543210"}`;
  const parse = (line: string) => parseStudioArgs(line.split(" ").filter(Boolean));
  it("entiende cada comando", () => {
    expect(parse("list")).toEqual({ ok: true, local: false, command: { kind: "list" } });
    expect(parse("--local show c-mi-juego")).toEqual({ ok: true, local: true, command: { kind: "show", slug: "mi-juego" } });
    expect(parse(`approve mi-juego ${CODE}`)).toMatchObject({ command: { kind: "approve", slug: "mi-juego", code: CODE } });
    expect(parse(`reject mi-juego ${CODE} no anda en celular`)).toMatchObject({ command: { reason: "no anda en celular" } });
    expect(parse("close")).toMatchObject({ command: { name: "uploads", on: false } });
    expect(parse("off")).toMatchObject({ command: { name: "games", on: false } });
  });
  it("no adivina", () => {
    for (const line of ["", "publicar x", "show", "show ../x", "approve mi-juego", "approve mi-juego 0123456789ab", `approve mi-juego ${CODE.slice(0, -1)}`, `approve mi-juego ${CODE.toUpperCase()}`, `reject mi-juego ${CODE}`]) expect(parse(line).ok, line).toBe(false);
  });
});

describe("pnpm verify:game", () => {
  async function setup() {
    const made = await game();
    const served = { slug: "estrellas", author: ANA, version: 1, build: made.build, meta: made.metaHash, tx: null };
    const release: Release = { ...served, ledger: 1, retired: false };
    const files = new Map<string, Uint8Array>([["_sgh/files.txt", text(made.list)], ["_sgh/listing.json", text(made.meta)], ...GAME.map((f) => [f.path, f.bytes] as [string, Uint8Array])]);
    const read = { file: async (path: string) => files.get(path) ?? null, wasSigned: async () => false };
    return { served, release, files, read };
  }

  it("coincide", async () => {
    const { served, release, read } = await setup();
    expect(await checkGame(served, release, read)).toMatchObject({ outcome: "match", files: 2, bad: [] });
  });

  it("si el hub cambia un archivo, la lista o la ficha, se nota", async () => {
    for (const path of ["js/main.js", "_sgh/files.txt", "_sgh/listing.json"]) {
      const { served, release, read, files } = await setup();
      files.set(path, text("otra cosa"));
      expect(await checkGame(served, release, read), path).toMatchObject({ outcome: "tampered", bad: [path] });
    }
    const { served, release, read, files } = await setup();
    files.delete("js/main.js");
    expect(await checkGame(served, release, read)).toMatchObject({ outcome: "tampered", bad: ["js/main.js"] });
  });

  it("si dice que es de otro autor, o no hay firma, se nota", async () => {
    const { served, release, read } = await setup();
    expect((await checkGame(served, null, read)).outcome).toBe("unsigned");
    expect((await checkGame({ ...served, author: BETO }, release, read)).outcome).toBe("unsigned");
    expect((await checkGame(served, { ...release, retired: true }, read)).outcome).toBe("retired");
  });

  it("con una versión más nueva firmada, busca la transacción de la que se sirve", async () => {
    const { served, release, read } = await setup();
    const newer = { ...release, version: 2, build: "0".repeat(64) };
    expect((await checkGame(served, newer, read)).outcome).toBe("older_unproven");
    expect((await checkGame(served, newer, { ...read, wasSigned: async () => true })).outcome).toBe("older");
  });
});

describe("el formulario", () => {
  it("dice qué falta, en el orden en que se completa", () => {
    expect(composeListing(emptyDraft("es"), { images: [], video: null }, "").missing).toEqual(["title", "slug", "tagline", "description", "controls", "genres", "author", "images", "rules"]);
  });

  it("limpia lo escrito y arma una ficha válida; una versión nueva parte de la anterior", async () => {
    const before = await listing({ authorUrl: "https://sitio.com/", credits: "Música de otro." });
    const draft = { ...draftFrom(before), accepted: true, title: "  Estrellas \u200b 2 ", authorUrl: "https://Sitio.com" };
    const made = composeListing(draft, { images: before.images, video: null }, before.key);
    expect(made.missing).toEqual([]);
    expect(checkListing(JSON.parse(listingText(made.listing!)))).toMatchObject({ title: "Estrellas 2", authorUrl: "https://sitio.com/", slug: "estrellas" });
    expect(draftFrom(before).accepted, "las reglas se aceptan de nuevo").toBe(false);
    const wrong: Record<string, Partial<Draft>> = { authorUrl: { authorUrl: "sitio.com" }, text: { langs: [] }, slug: { slug: "A" } };
    for (const [field, over] of Object.entries(wrong)) {
      expect(composeListing({ ...draft, ...over }, { images: before.images, video: null }, before.key).missing, field).toEqual([field]);
    }
  });

  it("la vista previa anda con todo vacío", () => {
    expect(draftManifest(emptyDraft("en"), null, { title: "Nombre", tagline: "Frase" })).toMatchObject({ title: "Nombre", tagline: "Frase" });
  });
});

it("las reglas dicen lo mismo en los dos idiomas: mismas secciones, misma cantidad de puntos", () => {
  expect(RULES.en.sections.map((s) => s.items.length)).toEqual(RULES.es.sections.map((s) => s.items.length));
  expect(JSON.stringify(RULES.en)).not.toMatch(/[áéíóúñ¿¡]/i);
});
