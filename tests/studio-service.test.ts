import { describe, expect, it } from "vitest";
import { games } from "@/lib/games/catalog";
import { localize } from "@/lib/games/i18n";
import { communityId, communitySlug } from "@/lib/studio/ids";
import { LIMITS, MB, PACK_BYTES, RESERVATION_MS, TICKET_MS } from "@/lib/studio/limits";
import { checkListing, cleanLine, cleanText, cleanUrl, ListingError, listingText, parseListing, slugFrom } from "@/lib/studio/listing";
import { isExecutable } from "@/lib/studio/inspect";
import { communityManifest } from "@/lib/studio/manifest";
import { encodePack } from "@/lib/studio/pack";
import { approve, findEntry, parseRegistry, published, reject, setSwitch, StudioError, usedBytes, EMPTY_REGISTRY } from "@/lib/studio/registry";
import { reportGame, requestUpload, retireGame, servedGames, studioStatus, submitPack } from "@/lib/studio/service";
import { updateRegistry } from "@/lib/studio/store";
import { ANA, BETO, GAME, game, KEY, listing, text, WEBP, world, type Made } from "./studio-fixtures";

const codeOf = async (work: () => unknown) => {
  try {
    await work();
  } catch (e) {
    return e instanceof StudioError ? e.code : e instanceof ListingError ? e.field : String(e);
  }
  return "sin error";
};

type World = ReturnType<typeof world>;
const pathOf = (w: World, made: Made) => w.packOf(made.listing.slug);
const ask = (w: World, made: Made, over: object = {}) => requestUpload({ meta: made.meta, key: KEY, bytes: made.bytes.length, ...over }, w.deps);

/** El camino feliz: firma, permiso, subida y aviso. */
async function send(w: World, made: Made, author = ANA, key = KEY) {
  w.chain.publish(author, made.listing.slug, made.build, made.metaHash);
  await ask(w, made, { key });
  w.packs.set(pathOf(w, made), made.bytes);
  return submitPack({ slug: made.listing.slug, key, tx: "ab".repeat(32) }, w.deps);
}
const decide = (w: World, change: Parameters<typeof updateRegistry>[1]) => updateRegistry(w.store, change);

describe("la ficha", () => {
  it("tiene una sola forma de escribirse, y es la que se firma", async () => {
    const made = await listing();
    const signed = listingText(made);
    expect(parseListing(signed)).toEqual(made);
    // El mismo contenido con otro orden, con un campo de más o con espacios no pasa.
    expect(await codeOf(() => parseListing(JSON.stringify({ ...made, extra: 1 })))).toBe("format");
    expect(await codeOf(() => parseListing(JSON.stringify(Object.fromEntries(Object.entries(made).reverse()))))).toBe("format");
    expect(await codeOf(() => parseListing(JSON.stringify(made, null, 1)))).toBe("format");
    expect(await codeOf(() => parseListing("no es json"))).toBe("format");
  });

  it("no deja entrar nada que pueda inyectar o disfrazarse", async () => {
    const made = await listing();
    const bad: [string, object][] = [
      ["title", { title: "Juego \u202egnp" }],
      ["title", { title: "Ju\u200bego" }],
      ["title", { title: " con espacios " }],
      ["title", { title: "" }],
      ["title", { title: "x".repeat(61) }],
      ["title", { title: ["a"] }],
      ["authorUrl", { authorUrl: "javascript:alert(1)" }],
      ["authorUrl", { authorUrl: "http://sitio.com/" }],
      ["authorUrl", { authorUrl: "https://usuario:clave@sitio.com/" }],
      ["authorUrl", { authorUrl: "https://localhost/" }],
      ["repoUrl", { repoUrl: "data:text/html,<script>1</script>" }],
      ["genres", { genres: ["Inventado"] }],
      ["genres", { genres: ["ZK"] }],
      ["genres", { genres: ["Arcade", "Arcade"] }],
      ["slug", { slug: "../otro" }],
      ["slug", { slug: "Mayus" }],
      ["license", { license: "lo que sea" }],
      ["images", { images: [] }],
      ["images", { images: [{ ...made.images[0], type: "image/svg+xml" }] }],
      ["images", { images: [{ ...made.images[0], bytes: LIMITS.imageBytes + 1 }] }],
      ["video", { video: { sha256: "0".repeat(64), bytes: 10, type: "text/html" } }],
      ["text", { text: {} }],
      ["tagline", { text: { es: { ...made.text.es, tagline: "dos\nrenglones" } } }],
    ];
    for (const [field, over] of bad) expect(await codeOf(() => checkListing({ ...made, ...over })), JSON.stringify(over)).toBe(field);
  });

  it("un intento de HTML queda como texto: se guarda y se muestra tal cual, sin interpretarse", async () => {
    const title = "<script>alert(1)</script>";
    const made = await listing({ title });
    // React escapa todo lo que muestra; acá se comprueba que nadie lo convierta en otra cosa antes.
    expect(parseListing(listingText(made)).title).toBe(title);
  });

  it("la limpieza del formulario da siempre algo que la ficha acepta", async () => {
    for (const raw of ["  hola\t mundo \n", "e\u034f\u0301", "a\u202eb\u200bc", "\u0000x\u0007", "ﬁn", "👩‍🚀 va"]) {
      const line = cleanLine(raw);
      expect(cleanLine(line), JSON.stringify(raw)).toBe(line);
      expect(checkListing(await listing({ title: line })).title).toBe(line);
    }
    const long = cleanText(" uno \r\n\r\n\r\n\r\n dos  tres \n");
    expect(long).toBe("uno\n\ndos tres");
    expect(cleanText(long)).toBe(long);
    expect(cleanUrl("https://Sitio.com")).toBe("https://sitio.com/");
    expect(cleanUrl("sitio.com")).toBeNull();
  });

  it("arma una dirección a partir del título", () => {
    expect(slugFrom("Ñandú: la Fuga!")).toBe("nandu-la-fuga");
    expect(slugFrom("  2048  ")).toBe("2048");
    expect(slugFrom("日本")).toBe("");
    expect(slugFrom("a".repeat(60))).toHaveLength(40);
  });
});

describe("los ids", () => {
  it("nunca chocan con el catálogo", () => {
    for (const g of games) expect(communitySlug(g.id), g.id).toBeNull();
    expect(communitySlug(communityId("mi-juego"))).toBe("mi-juego");
    for (const id of ["c-", "c-a", "c-../x", "c-A", "c--x", "mi-juego"]) expect(communitySlug(id), id).toBeNull();
  });
});

describe("publicar", () => {
  it("de la firma a la tienda, con la revisión en el medio", async () => {
    const w = world();
    const made = await game();
    const status = await send(w, made);
    expect(status.candidate).toMatchObject({ state: "review", version: 1, build: made.build });
    expect(status.candidate!.preview!.entry).toBe(`/community/estrellas/p-${KEY}/_sgh/frame.html`);

    // Nada de un desconocido aparece sin aprobación.
    expect(published(w.registry())).toEqual([]);
    expect(await servedGames(w.deps)).toEqual([]);

    await decide(w, (r) => approve(r, "estrellas", w.codeOf("estrellas"), w.now()));
    expect(await servedGames(w.deps)).toEqual([{ slug: "estrellas", author: ANA, version: 1, build: made.build, meta: made.metaHash, tx: "ab".repeat(32) }]);
  });

  it("sin firma en la red no hay permiso, y con la de otra ficha tampoco", async () => {
    const w = world();
    const made = await game();
    expect(await codeOf(() => ask(w, made))).toBe("not_signed");
    w.chain.publish(ANA, "estrellas", made.build, "0".repeat(64));
    expect(await codeOf(() => ask(w, made))).toBe("not_signed");
    w.chain.publish(ANA, "estrellas", made.build, made.metaHash);
    expect(await codeOf(() => ask(w, made))).toBe("sin error");
    w.chain.retire("estrellas");
    expect(await codeOf(() => ask(w, made))).toBe("retired");
  });

  it("nadie sube en nombre del autor: hace falta la clave que firmó", async () => {
    const w = world();
    const made = await game();
    w.chain.publish(ANA, "estrellas", made.build, made.metaHash);
    expect(await codeOf(() => ask(w, made, { key: "f".repeat(32) }))).toBe("wrong_key");
    await ask(w, made);
    expect(await codeOf(() => submitPack({ slug: "estrellas", key: "f".repeat(32) }, w.deps))).toBe("wrong_key");
    expect(w.registry().entries[0].candidate!.state).toBe("uploading");
  });

  it("mentir la huella: un paquete que no es el firmado se descarta y se borra", async () => {
    const w = world();
    const made = await game();
    const other = await encodePack({ meta: made.meta, files: [GAME[0], { path: "js/main.js", bytes: text("robarTodo()") }], media: [WEBP] });
    w.chain.publish(ANA, "estrellas", made.build, made.metaHash);
    await ask(w, made, { bytes: other.bytes.length });
    w.packs.set(pathOf(w, made), other.bytes);
    const status = await submitPack({ slug: "estrellas", key: KEY }, w.deps);
    expect(status.candidate).toMatchObject({ state: "failed", reason: "hash_mismatch: build", preview: null });
    expect(w.packs.size).toBe(0);
    expect(await codeOf(() => decide(w, (r) => approve(r, "estrellas", w.codeOf("estrellas"), w.now())))).toBe("not_found");
  });

  it("subir de más: el permiso es para un tamaño, y se vuelve a medir al bajarlo", async () => {
    const w = world();
    const made = await game();
    w.chain.publish(ANA, "estrellas", made.build, made.metaHash);
    expect(await codeOf(() => ask(w, made, { bytes: PACK_BYTES + 1 }))).toBe("too_big");
    for (const bytes of [0, -1, 1.5, "10", null, Infinity]) expect(await codeOf(() => ask(w, made, { bytes })), String(bytes)).toBe("bad_request");
    const { ticket } = await ask(w, made);
    expect(ticket).toMatchObject({ pathname: pathOf(w, made), token: `permiso:${pathOf(w, made)}:${made.bytes.length}` });
    w.packs.set(pathOf(w, made), new Uint8Array(made.bytes.length + 1));
    expect(await codeOf(() => submitPack({ slug: "estrellas", key: KEY }, w.deps))).not.toBe("sin error");
    expect(w.registry().entries[0].candidate!.state).toBe("uploading");
  });

  it("pisar el juego de otro: el nombre es de quien lo firmó primero", async () => {
    const w = world();
    const made = await game();
    await send(w, made);
    await decide(w, (r) => approve(r, "estrellas", w.codeOf("estrellas"), w.now()));
    const stolen = await game({ author: "Beto" });
    expect(() => w.chain.publish(BETO, "estrellas", stolen.build, stolen.metaHash)).toThrow("NotYourSlug");
    expect(await codeOf(() => ask(w, stolen))).toBe("not_signed");
    // Y si el contrato fallara y dijera otra cosa, el registro tampoco lo deja.
    w.chain.releases.set("estrellas", { ...w.chain.releases.get("estrellas")!, author: BETO, meta: stolen.metaHash, version: 2 });
    expect(await codeOf(() => ask(w, stolen))).toBe("name_taken");
    expect((await servedGames(w.deps))[0].author).toBe(ANA);
  });

  it("un programa disfrazado o una imagen que no lo es no pasan del chequeo", async () => {
    const exe = new Uint8Array(200);
    exe.set(text("MZ"));
    exe[0x3c] = 0x80;
    exe.set([0x50, 0x45, 0, 0], 0x80);
    expect(isExecutable(exe)).toBe(true);
    expect(isExecutable(new Uint8Array([0x7f, 0x45, 0x4c, 0x46, ...new Uint8Array(80)]))).toBe(true);
    expect(isExecutable(text("MZ esto es un texto que empieza parecido, nada más, y sigue bastante largo"))).toBe(false);
    const w = world();
    const status = await send(w, await game({}, [...GAME, { path: "datos.bin", bytes: exe }]));
    expect(status.candidate).toMatchObject({ state: "failed", reason: "bad_type: datos.bin" });
  });

  it("anota lo sospechoso para quien revisa, sin decidir", async () => {
    const w = world();
    const main = "fetch('https://malo.example.net/x'); new RTCPeerConnection(); window.ethereum; // http://www.w3.org/2000/svg";
    const status = await send(w, await game({ title: games[0].title }, [GAME[0], { path: "js/main.js", bytes: text(main) }]));
    expect(status.candidate!.state).toBe("review");
    expect(status.candidate!.notes).toEqual(
      expect.arrayContaining([
        { code: "external_hosts", detail: "malo.example.net" },
        { code: "webrtc", detail: "js/main.js" },
        { code: "wallet", detail: "js/main.js" },
        { code: "similar_name", detail: games[0].title },
      ]),
    );
  });

  it("reintentar no gasta otra subida ni pide otro lugar", async () => {
    const w = world();
    const made = await game();
    w.chain.publish(ANA, "estrellas", made.build, made.metaHash);
    await ask(w, made);
    await ask(w, made);
    expect(w.registry().month).toMatchObject({ uploads: 1, byAuthor: { [ANA]: 1 } });
    expect(await codeOf(() => submitPack({ slug: "estrellas", key: KEY }, w.deps)), "todavía no subió nada").toBe("missing_pack");
    w.packs.set(pathOf(w, made), made.bytes);
    await submitPack({ slug: "estrellas", key: KEY }, w.deps);
    expect((await submitPack({ slug: "estrellas", key: KEY }, w.deps)).candidate!.state).toBe("review");
    expect(await ask(w, made)).toEqual({ ticket: null });
  });
});

describe("la revisión", () => {
  it("se aprueba lo que se miró: si el autor manda otra versión mientras tanto, no pasa", async () => {
    const w = world();
    const first = await game();
    await send(w, first);
    const seen = w.codeOf("estrellas");
    const second = await game({}, [GAME[0], { path: "js/main.js", bytes: text("otra cosa") }]);
    await send(w, second);
    expect(await codeOf(() => decide(w, (r) => approve(r, "estrellas", seen, w.now())))).toBe("changed");
    expect(await codeOf(() => decide(w, (r) => approve(r, "estrellas", second.build.slice(0, 12), w.now())))).toBe("bad_request");
    expect(await codeOf(() => decide(w, (r) => approve(r, "estrellas", w.codeOf("estrellas"), w.now())))).toBe("sin error");
  });

  it("una versión nueva no toca a la publicada hasta que se aprueba", async () => {
    const w = world();
    const first = await game();
    await send(w, first);
    await decide(w, (r) => approve(r, "estrellas", w.codeOf("estrellas"), w.now()));
    const second = await game({}, [GAME[0], { path: "js/main.js", bytes: text("v2") }]);
    const firstPack = w.registry().entries[0].live!.pack;
    await send(w, second);
    expect((await servedGames(w.deps))[0]).toMatchObject({ version: 1, build: first.build });
    expect(w.packs.size).toBe(2);
    await decide(w, (r) => reject(r, "estrellas", w.codeOf("estrellas"), "No abre en celular", w.now()));
    expect((await servedGames(w.deps))[0].version).toBe(1);
    expect(w.packs.has(firstPack)).toBe(true);
    const third = await game({}, [GAME[0], { path: "js/main.js", bytes: text("v3") }]);
    await send(w, third);
    await decide(w, (r) => approve(r, "estrellas", w.codeOf("estrellas"), w.now()));
    expect((await servedGames(w.deps))[0]).toMatchObject({ version: 3, build: third.build });
    expect([...w.packs.keys()], "queda sólo el paquete publicado").toEqual([w.registry().entries[0].live!.pack]);
  });

  it("un rechazo lleva motivo, y lo lee sólo el autor", async () => {
    const w = world();
    const made = await game();
    await send(w, made);
    expect(await codeOf(() => decide(w, (r) => reject(r, "estrellas", w.codeOf("estrellas"), "  ", w.now())))).toBe("bad_request");
    await decide(w, (r) => reject(r, "estrellas", w.codeOf("estrellas"), "La música es de otro juego", w.now()));
    const other = await studioStatus({ author: ANA, keys: {} }, w.deps);
    expect(other.games[0].candidate).toMatchObject({ state: "rejected", reason: null, notes: [], preview: null });
    const mine = await studioStatus({ author: null, keys: { estrellas: KEY } }, w.deps);
    expect(mine.games[0].candidate!.reason).toBe("La música es de otro juego");
    const guess = await studioStatus({ author: null, keys: { estrellas: "f".repeat(32) } }, w.deps);
    expect(guess.games).toEqual([]);
    expect(JSON.stringify([other, mine.games[0].live]), "la clave no sale en ninguna respuesta").not.toContain(KEY);
  });

  it("retirar: el hub lo lee del contrato, no de quien avisa", async () => {
    const w = world();
    const made = await game();
    await send(w, made);
    await decide(w, (r) => approve(r, "estrellas", w.codeOf("estrellas"), w.now()));
    expect(await codeOf(() => retireGame({ slug: "estrellas" }, w.deps))).toBe("not_signed");
    expect(await servedGames(w.deps)).toHaveLength(1);
    w.chain.retire("estrellas");
    await retireGame({ slug: "estrellas" }, w.deps);
    expect(await servedGames(w.deps)).toEqual([]);
    expect(w.packs.size).toBe(0);
  });

  it("los dos interruptores", async () => {
    expect(EMPTY_REGISTRY.uploads, "cerrado hasta que el dueño lo abra").toBe(false);
    const w = world({ uploads: false });
    const made = await game();
    w.chain.publish(ANA, "estrellas", made.build, made.metaHash);
    expect(await codeOf(() => ask(w, made))).toBe("closed");
    await decide(w, (r) => setSwitch(r, "uploads", true, w.now()));
    await send(w, made);
    await decide(w, (r) => approve(r, "estrellas", w.codeOf("estrellas"), w.now()));
    await decide(w, (r) => setSwitch(r, "games", false, w.now()));
    expect(await servedGames(w.deps)).toEqual([]);
  });
});

describe("los topes de todo el hub", () => {
  const many = async (w: World, n: number, author = ANA, bytes?: number) => {
    const made = await game({ slug: `juego-${n}`, title: `Juego ${n}` });
    w.chain.publish(author, `juego-${n}`, made.build, made.metaHash);
    return codeOf(() => ask(w, made, bytes ? { bytes } : {}));
  };
  const account = (n: number) => `G${"A".repeat(50)}${String.fromCharCode(65 + (n % 26))}${String.fromCharCode(65 + Math.floor(n / 26))}AAA`;

  it("por cuenta, en la cola y por mes", async () => {
    const w = world();
    expect(await many(w, 1)).toBe("sin error");
    expect(await many(w, 2)).toBe("sin error");
    expect(await many(w, 3), "dos esperando por cuenta").toBe("author_limit");
    for (let n = 4; n <= LIMITS.queue + 1; n++) expect(await many(w, n, account(n)), String(n)).toBe("sin error");
    expect(await many(w, 99, account(99))).toBe("queue_full");
  });

  it("los permisos sin archivo se sueltan solos, y lo que quede en Blob se borra", async () => {
    expect(RESERVATION_MS, "el permiso vence antes que la reserva").toBeGreaterThan(TICKET_MS);
    const w = world();
    for (let n = 1; n <= LIMITS.queue; n++) await many(w, n, account(n));
    w.packs.set("studio/v1/packs/juego-1/basura", new Uint8Array(5));
    w.wait(RESERVATION_MS + 1);
    expect(await many(w, 50, account(50))).toBe("sin error");
    expect(w.registry().entries.map((e) => e.slug)).toEqual(["juego-50"]);
  });

  it("nunca ocupa más que el tope, ni cambiando de versión para que se pierda la cuenta", async () => {
    const w = world();
    const full = Math.floor(LIMITS.hubBytes / PACK_BYTES);
    for (let n = 0; n < full; n++) {
      expect(await many(w, 100 + n, account(n), PACK_BYTES), String(n)).toBe("sin error");
    }
    expect(usedBytes(w.registry())).toBeLessThanOrEqual(LIMITS.hubBytes);
    expect(await many(w, 200, account(200), PACK_BYTES)).toBe("hub_full");
    // Pide lugar con otra versión: la anterior todavía puede subir su archivo, así que sigue contando.
    const again = await game({ slug: "juego-100", title: "Juego 100" }, [...GAME, { path: "a.txt", bytes: text("a") }]);
    w.chain.publish(account(0), "juego-100", again.build, again.metaHash);
    await codeOf(() => ask(w, again, { bytes: PACK_BYTES }));
    expect(usedBytes(w.registry())).toBeLessThanOrEqual(LIMITS.hubBytes);
  });

  it("un paquete reemplazado antes de tiempo se vuelve a borrar cuando vence su permiso", async () => {
    const w = world();
    const first = await game();
    w.chain.publish(ANA, "estrellas", first.build, first.metaHash);
    await ask(w, first);
    const oldPack = pathOf(w, first);
    const second = await game({}, [...GAME, { path: "a.txt", bytes: text("a") }]);
    w.chain.publish(ANA, "estrellas", second.build, second.metaHash);
    await ask(w, second);
    // Sube el viejo recién ahora, con el permiso que todavía no venció.
    w.packs.set(oldPack, first.bytes);
    expect(w.registry().orphans.map((o) => o.pack)).toEqual([oldPack]);
    w.wait(RESERVATION_MS + 1);
    await many(w, 7, BETO);
    expect(w.packs.has(oldPack)).toBe(false);
    expect(w.registry().orphans).toEqual([]);
  });

  it("por mes: ni con cuentas nuevas se gastan las escrituras de Blob", async () => {
    const w = world({ month: { id: "2026-12", uploads: LIMITS.monthUploads - 1, reports: 0, byAuthor: {} } });
    expect(await many(w, 1)).toBe("sin error");
    expect(await many(w, 2, BETO)).toBe("month_limit");
    w.wait(5 * 24 * 3600_000);
    expect(await many(w, 3, BETO), "en enero arranca de cero").toBe("sin error");
    // Cuatro escrituras por juego: reservar, subir, anotar y decidir.
    expect(LIMITS.monthUploads * 4 + LIMITS.monthReports).toBeLessThan(2000 / 3);
    expect(LIMITS.hubBytes).toBeLessThan(1000 * MB);
    expect(LIMITS.fileBytes, "la CDN no guarda más de 10 MB").toBeLessThan(10_000_000);
  });
});

describe("denuncias", () => {
  it("se anotan, no bajan nada solas, y tienen tope", async () => {
    const w = world();
    const made = await game();
    await send(w, made);
    expect(await codeOf(() => reportGame({ slug: "estrellas", reason: "scam" }, w.deps)), "sin publicar no hay qué denunciar").toBe("not_found");
    await decide(w, (r) => approve(r, "estrellas", w.codeOf("estrellas"), w.now()));
    await reportGame({ slug: "estrellas", reason: "scam" }, w.deps);
    await reportGame({ slug: "estrellas", reason: "copied" }, w.deps);
    expect(w.registry().reports.estrellas).toMatchObject({ total: 2, reasons: { scam: 1, copied: 1 } });
    expect(await codeOf(() => reportGame({ slug: "estrellas", reason: "porque sí" }, w.deps))).toBe("bad_request");
    expect(await servedGames(w.deps)).toHaveLength(1);
    await decide(w, (r) => ({ registry: { ...r, month: { ...r.month, reports: LIMITS.monthReports } }, drop: [] }));
    expect(await codeOf(() => reportGame({ slug: "estrellas", reason: "scam" }, w.deps))).toBe("month_limit");
  });
});

describe("el registro guardado", () => {
  it("dos cambios a la vez no se pisan", async () => {
    const w = world();
    const [a, b] = [await game({ slug: "uno-uno" }), await game({ slug: "dos-dos" })];
    w.chain.publish(ANA, "uno-uno", a.build, a.metaHash);
    w.chain.publish(BETO, "dos-dos", b.build, b.metaHash);
    await Promise.all([ask(w, a), ask(w, b)]);
    expect(w.registry().entries.map((e) => e.slug).sort()).toEqual(["dos-dos", "uno-uno"]);
  });

  it("una entrada rota se descarta sola; un archivo que no es un registro no se pisa", async () => {
    const w = world();
    const made = await game();
    await send(w, made);
    await decide(w, (r) => approve(r, "estrellas", w.codeOf("estrellas"), w.now()));
    const raw = JSON.parse(w.raw());
    raw.entries[0].live.listing.title = "\u202e";
    raw.entries.push({ slug: "../x", author: ANA }, null, 7);
    expect(published(parseRegistry(raw))).toEqual([]);
    expect(() => parseRegistry({})).toThrow();
    expect(() => parseRegistry(null)).toThrow();
  });
});

it("la ficha se muestra en el idioma de la página, y si falta, en el que hay", async () => {
  const w = world();
  const both = await game({ text: { es: { tagline: "Hola.", description: "Juego.", controls: "Flechas." }, en: { tagline: "Hi.", description: "Game.", controls: "Arrows." } } });
  await send(w, both);
  await decide(w, (r) => approve(r, "estrellas", w.codeOf("estrellas"), w.now()));
  const manifest = communityManifest(findEntry(w.registry(), "estrellas")!.live!, { origin: "https://juegos.example" });
  expect(localize(manifest, "en").tagline).toBe("Hi.");
  expect(localize(manifest, "es").tagline).toBe("Hola.");
  expect(manifest).toMatchObject({ id: "c-estrellas", sdk: false, origin: "community-build", entry: `/community/estrellas/${both.build}/_sgh/frame.html` });
  expect(manifest.cover.image).toMatch(/^https:\/\/juegos\.example\/community\/estrellas\/[0-9a-f]{64}\/_sgh\/media\/[0-9a-f]{64}\.webp$/);
  const only = await game();
  expect(localize({ ...manifest, community: { ...manifest.community!, texts: only.listing.text } }, "en").tagline).toBe("Hola.");
});
