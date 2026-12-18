import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getDictionary } from "@/lib/i18n";
import { parseTakedownArgs, takedownToken } from "@/lib/takedowns/cli";
import {
  addNotice,
  addTakedown,
  EMPTY_DENYLIST,
  gameIdFromPath,
  isHostedBuildFile,
  isValidGameId,
  liftTakedown,
  parseDenylist,
  parseIdList,
  parseRemovedResponse,
  removedIds,
  servedOnGamesOrigin,
  TAKEDOWN_CHECKED_EXT,
} from "@/lib/takedowns/model";
import { removedGameIds, resetTakedownCache } from "@/lib/takedowns/store";

const blob = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn() }));
vi.mock("@vercel/blob", () => ({
  get: blob.get,
  put: blob.put,
  BlobPreconditionFailedError: class extends Error {},
}));


/** Lo que devuelve `get` de @vercel/blob para un JSON guardado. */
function stored(data: unknown, etag = "etag-1") {
  return { statusCode: 200, stream: new Response(JSON.stringify(data)).body, blob: { etag } };
}

describe("la lista de bajas", () => {
  it("lee una lista guardada y descarta lo que está roto", () => {
    const list = parseDenylist({
      updatedAt: "2026-12-18T10:00:00Z",
      entries: [
        { id: "hextris", removedAt: "2026-12-18T10:00:00Z", reason: "aviso 1" },
        { id: "hextris", removedAt: "2026-12-19T10:00:00Z" },
        { id: "../etc", removedAt: "2026-12-18T10:00:00Z" },
        { id: 42 },
        null,
        { id: "pingus", removedAt: "cualquier cosa" },
      ],
    });
    expect(list.entries.map((e) => e.id)).toEqual(["hextris", "pingus"]);
    expect(list.entries[0]).toEqual({ id: "hextris", removedAt: "2026-12-18T10:00:00.000Z", reason: "aviso 1" });
    expect(list.entries[1].removedAt).toBe(new Date(0).toISOString());
    expect(list.updatedAt).toBe("2026-12-18T10:00:00.000Z");
  });

  it("algo que no es una lista da la lista vacía", () => {
    for (const raw of [null, undefined, "x", 3, [], { entries: "no" }]) expect(parseDenylist(raw).entries, String(raw)).toEqual([]);
  });

  it("sumar una baja anota la fecha y el motivo; repetirla no cambia nada", () => {
    const now = new Date("2026-12-18T12:00:00Z");
    const first = addTakedown(EMPTY_DENYLIST, "hextris", { reason: "  aviso\n 7  ", now });
    expect(first.changed).toBe(true);
    expect(first.list.entries).toEqual([{ id: "hextris", removedAt: now.toISOString(), reason: "aviso 7" }]);
    expect(first.list.updatedAt).toBe(now.toISOString());
    const again = addTakedown(first.list, "hextris", { now: new Date("2026-12-20T00:00:00Z") });
    expect(again.changed).toBe(false);
    expect(again.list).toBe(first.list);
  });

  it("levantar una baja saca sólo ese id de las activas y no borra nada del registro", () => {
    const removedAt = new Date("2026-12-18T12:00:00Z");
    const liftedAt = new Date("2026-12-19T09:00:00Z");
    let list = addTakedown(EMPTY_DENYLIST, "a", { reason: "aviso #1", now: removedAt }).list;
    list = addTakedown(list, "b").list;
    const lifted = liftTakedown(list, "a", { reason: "contranotificación #2", now: liftedAt });
    expect(lifted.changed).toBe(true);
    expect([...removedIds(lifted.list)]).toEqual(["b"]);
    expect(lifted.list.entries[0]).toEqual({
      id: "a",
      removedAt: removedAt.toISOString(),
      reason: "aviso #1",
      liftedAt: liftedAt.toISOString(),
      liftReason: "contranotificación #2",
    });
    expect(lifted.list.entries).toHaveLength(2);
    expect(liftTakedown(lifted.list, "a").changed).toBe(false);
  });

  it("un juego puede volver a bajarse: la historia queda entera y hay una sola baja activa", () => {
    let list = addTakedown(EMPTY_DENYLIST, "a", { now: new Date("2026-01-01T00:00:00Z") }).list;
    list = liftTakedown(list, "a", { now: new Date("2026-01-02T00:00:00Z") }).list;
    list = addTakedown(list, "a", { reason: "aviso #9", now: new Date("2026-02-01T00:00:00Z") }).list;
    expect(list.entries.map((e) => [e.id, e.liftedAt ?? null])).toEqual([
      ["a", "2026-01-02T00:00:00.000Z"],
      ["a", null],
    ]);
    expect([...removedIds(list)]).toEqual(["a"]);
    // Releída del archivo, sigue igual.
    expect(parseDenylist(JSON.parse(JSON.stringify(list)))).toEqual(list);
  });

  it("los avisos sin baja quedan anotados con su fecha", () => {
    const now = new Date("2026-12-20T10:00:00Z");
    const { list, changed } = addNotice(EMPTY_DENYLIST, "hextris", "  aviso #4:\n créditos corregidos ", { now });
    expect(changed).toBe(true);
    expect(list.notices).toEqual([{ at: now.toISOString(), gameId: "hextris", note: "aviso #4: créditos corregidos" }]);
    expect(removedIds(list).size).toBe(0);
    expect(addNotice(list, null, "aviso #5: rechazado").list.notices[1].gameId).toBeNull();
    expect(() => addNotice(list, "a/b", "x")).toThrow();
    expect(() => addNotice(list, null, "   ")).toThrow();
    const parsed = parseDenylist({ notices: [{ at: "2026-12-20T10:00:00Z", gameId: "../x", note: "aviso #6" }, { note: "" }, null] });
    expect(parsed.notices).toEqual([{ at: "2026-12-20T10:00:00.000Z", gameId: null, note: "aviso #6" }]);
  });

  it("no acepta ids con barras, puntos dobles o vacíos", () => {
    for (const bad of ["", "a/b", "..", "a..b", " x", "x y", "/games"]) expect(isValidGameId(bad), bad).toBe(false);
    for (const ok of ["runa", "human-vs-bots", "_savecheck", "juego.2"]) expect(isValidGameId(ok), ok).toBe(true);
    expect(() => addTakedown(EMPTY_DENYLIST, "a/b")).toThrow();
  });

  it("lee las listas de ids de una variable y de la API", () => {
    expect(parseIdList(" a, b c,,a ../x ")).toEqual(["a", "b", "c"]);
    expect(parseIdList(undefined)).toEqual([]);
    expect([...parseRemovedResponse({ ids: ["a", "b/c", 3] })]).toEqual(["a"]);
    expect(parseRemovedResponse(null).size).toBe(0);
    expect(parseRemovedResponse({ ids: "a" }).size).toBe(0);
  });
});

describe("a qué juego apunta una ruta", () => {
  it("la ficha, el launcher y los archivos del build", () => {
    expect(gameIdFromPath("/es/games/hextris")).toBe("hextris");
    expect(gameIdFromPath("/en/play/hextris")).toBe("hextris");
    expect(gameIdFromPath("/en/play/hextris/")).toBe("hextris");
    expect(gameIdFromPath("/games/hextris/index.html")).toBe("hextris");
    expect(gameIdFromPath("/games/hextris/assets/a.wasm")).toBe("hextris");
    expect(gameIdFromPath("/es/games/human%2Dvs-bots")).toBe("human-vs-bots");
  });

  it("cualquier otra ruta, ninguno", () => {
    for (const p of ["/", "/es", "/es/explorar", "/fr/games/x", "/es/games/", "/api/rankings", "/sdk/hub-sdk.js", "/es/games/%E0%A4%A", "/es/games/a%2Fb"]) {
      expect(gameIdFromPath(p), p).toBeNull();
    }
  });

  it("distingue un archivo de un build de una ruta de página", () => {
    expect(isHostedBuildFile("/games/hextris/index.html")).toBe(true);
    expect(isHostedBuildFile("/games/hextris/")).toBe(false);
    expect(isHostedBuildFile("/es/games/hextris")).toBe(false);
  });

  it("el origen de juegos sólo sirve builds y el SDK", () => {
    expect(servedOnGamesOrigin("/games/hextris/index.html")).toBe(true);
    expect(servedOnGamesOrigin("/sdk/hub-sdk.js")).toBe(true);
    for (const p of ["/", "/es", "/es/profile", "/es/games/hextris", "/api/rankings"]) expect(servedOnGamesOrigin(p), p).toBe(false);
  });
});

describe("leer las bajas en el servidor", () => {
  beforeEach(() => {
    resetTakedownCache();
    blob.get.mockReset();
    vi.unstubAllEnvs();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it("sin token no toca Blob: sólo las bajas extra de la variable local", async () => {
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "");
    vi.stubEnv("SGH_TAKEDOWNS_EXTRA", "a, b");
    expect([...(await removedGameIds())]).toEqual(["a", "b"]);
    expect(blob.get).not.toHaveBeenCalled();
  });

  it("con token lee la lista y la guarda un minuto", async () => {
    vi.useFakeTimers();
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "token-de-prueba");
    blob.get.mockImplementation(async () => stored({ entries: [{ id: "hextris", removedAt: "2026-12-18T00:00:00Z" }] }));
    expect([...(await removedGameIds())]).toEqual(["hextris"]);
    expect([...(await removedGameIds())]).toEqual(["hextris"]);
    expect(blob.get).toHaveBeenCalledTimes(1);
    expect(blob.get.mock.calls[0][1]).toMatchObject({ access: "private", useCache: false });

    vi.advanceTimersByTime(61_000);
    blob.get.mockImplementation(async () => stored({ entries: [] }));
    expect((await removedGameIds()).size).toBe(0);
    expect(blob.get).toHaveBeenCalledTimes(2);
  });

  it("pedidos a la vez comparten una sola lectura", async () => {
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "token-de-prueba");
    blob.get.mockImplementation(async () => stored({ entries: [{ id: "x", removedAt: "2026-12-18T00:00:00Z" }] }));
    const all = await Promise.all([removedGameIds(), removedGameIds(), removedGameIds()]);
    expect(all.every((ids) => ids.has("x"))).toBe(true);
    expect(blob.get).toHaveBeenCalledTimes(1);
  });

  it("si Blob falla, sigue con la última lista conocida y reintenta pronto", async () => {
    vi.useFakeTimers();
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "token-de-prueba");
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    blob.get.mockImplementation(async () => stored({ entries: [{ id: "hextris", removedAt: "2026-12-18T00:00:00Z" }] }));
    await removedGameIds();

    vi.advanceTimersByTime(61_000);
    blob.get.mockImplementation(async () => {
      throw new Error("Blob caído");
    });
    expect([...(await removedGameIds())]).toEqual(["hextris"]);

    // Reintenta a los diez segundos, no al minuto.
    vi.advanceTimersByTime(11_000);
    blob.get.mockImplementation(async () => stored({ entries: [] }));
    expect((await removedGameIds()).size).toBe(0);
    error.mockRestore();
  });

  it("sin ninguna lectura buena y con Blob caído, no hay bajas (el hub sigue andando)", async () => {
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "token-de-prueba");
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    blob.get.mockImplementation(async () => stored("{ esto no es json"));
    // `stored` serializa el string: el JSON es válido pero no es una lista.
    expect((await removedGameIds()).size).toBe(0);
    resetTakedownCache();
    blob.get.mockImplementation(async () => ({ statusCode: 200, stream: new Response("{roto").body, blob: { etag: "e" } }));
    expect((await removedGameIds()).size).toBe(0);
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  it("un Blob que no contesta se corta a tiempo", async () => {
    vi.useFakeTimers();
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "token-de-prueba");
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    blob.get.mockImplementation(() => new Promise(() => {}));
    const pending = removedGameIds();
    vi.advanceTimersByTime(1_600);
    expect((await pending).size).toBe(0);
    error.mockRestore();
  });
});

describe("el script de bajas", () => {
  it("no corre sin un token explícito", () => {
    expect(takedownToken({})).toBeNull();
    expect(takedownToken({ TAKEDOWN_BLOB_TOKEN: "   " })).toBeNull();
    // El token de los rankings no alcanza: tiene que ser el explícito.
    expect(takedownToken({ BLOB_READ_WRITE_TOKEN: "vercel_blob_rw_x" })).toBeNull();
    expect(takedownToken({ TAKEDOWN_BLOB_TOKEN: " vercel_blob_rw_x " })).toBe("vercel_blob_rw_x");
  });

  it("entiende list, add, remove y note", () => {
    expect(parseTakedownArgs(["list"])).toEqual({ ok: true, command: { kind: "list" } });
    expect(parseTakedownArgs(["add", "hextris", "aviso", "7"])).toEqual({
      ok: true,
      command: { kind: "add", id: "hextris", reason: "aviso 7", force: false },
    });
    expect(parseTakedownArgs(["add", "viejo", "--force"])).toEqual({ ok: true, command: { kind: "add", id: "viejo", force: true } });
    expect(parseTakedownArgs(["remove", "hextris"])).toEqual({ ok: true, command: { kind: "remove", id: "hextris" } });
    expect(parseTakedownArgs(["remove", "hextris", "contranotificación", "#2"])).toEqual({
      ok: true,
      command: { kind: "remove", id: "hextris", reason: "contranotificación #2" },
    });
    expect(parseTakedownArgs(["note", "hextris", "aviso #4: créditos corregidos"])).toEqual({
      ok: true,
      command: { kind: "note", id: "hextris", note: "aviso #4: créditos corregidos" },
    });
    expect(parseTakedownArgs(["note", "-", "aviso #5"])).toEqual({ ok: true, command: { kind: "note", id: null, note: "aviso #5" } });
  });

  it("rechaza lo que no entiende", () => {
    for (const argv of [[], ["borrar", "x"], ["add"], ["add", "a/b"], ["remove"], ["list", "x"], ["note", "x"], ["note", "a/b", "y"], ["note"]]) {
      expect(parseTakedownArgs(argv).ok, argv.join(" ")).toBe(false);
    }
  });
});

describe("lo que /legal/takedown promete de una baja", () => {
  // El proxy corta con 410 sólo la entrada y los binarios grandes de un build
  // alojado (TAKEDOWN_CHECKED_EXT); el resto de los archivos sigue público
  // hasta el deploy que saca el build. La página tiene que decir eso mismo.
  it("nombra justo las extensiones que corta el proxy, en los dos idiomas", () => {
    for (const lang of ["es", "en"] as const) {
      const text = getDictionary(lang).takedown.afterItems.join(" ");
      for (const ext of TAKEDOWN_CHECKED_EXT) expect(text, `${lang} .${ext}`).toContain(`.${ext}`);
      expect(text, lang).toMatch(lang === "es" ? /deploy siguiente/ : /next deploy/);
      expect(text, lang).not.toMatch(/el build dejan? de servirse|the build stop/);
    }
  });
});
