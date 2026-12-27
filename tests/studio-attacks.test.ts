import { beforeEach, describe, expect, it } from "vitest";
import { TICKET_MS, RESERVATION_MS } from "@/lib/studio/limits";
import { approve, findEntry, published, reject, setSwitch, StudioError } from "@/lib/studio/registry";
import { forgetIndexes, serveCommunity } from "@/lib/studio/serve";
import { reportGame, requestUpload, retireGame, servedGames, studioStatus, submitPack } from "@/lib/studio/service";
import { packPath, updateRegistry, type StudioStore } from "@/lib/studio/store";
import { ANA, GAME, game, KEY, text, world, type Made } from "./studio-fixtures";

/**
 * Lo que intentaría alguien para cambiar un juego después de la revisión, o para
 * gastar el plan gratuito del hub. Salió de una revisión de seguridad: cada caso
 * funcionaba antes de arreglarlo.
 */

const codeOf = async (work: () => unknown) => {
  try {
    await work();
  } catch (e) {
    return e instanceof StudioError ? e.code : String(e);
  }
  return "sin error";
};

/** Un Blob que hace con un permiso lo que hace el de verdad: ruta fija, tope de tamaño, vencimiento y no pisar. */
function attack() {
  const w = world();
  const tickets = new Map<string, { pack: string; max: number; until: number }>();
  const store: StudioStore = {
    ...w.store,
    ticket: async (pack, bytes, now) => {
      const token = `permiso-${tickets.size}`;
      tickets.set(token, { pack, max: bytes, until: now.getTime() + TICKET_MS });
      return { kind: "blob", pathname: pack, token };
    },
  };
  const deps = { ...w.deps, store };
  const put = (token: string, bytes: Uint8Array) => {
    const ticket = tickets.get(token)!;
    if (w.now().getTime() > ticket.until) throw new Error("vencido");
    if (bytes.length > ticket.max) throw new Error("muy grande");
    if (w.packs.has(ticket.pack)) throw new Error("ya existe");
    w.packs.set(ticket.pack, bytes);
  };
  const ask = async (made: Made, bytes = made.bytes.length) => {
    const { ticket } = await requestUpload({ meta: made.meta, key: KEY, bytes }, deps);
    return ticket && ticket.kind === "blob" ? ticket : null;
  };
  const sign = (made: Made) => w.chain.publish(ANA, "estrellas", made.build, made.metaHash);
  const send = async (made: Made) => {
    sign(made);
    const ticket = await ask(made);
    put(ticket!.token, made.bytes);
    await submitPack({ slug: "estrellas", key: KEY }, deps);
    return ticket!;
  };
  const publish = async (made: Made) => {
    const ticket = await send(made);
    await updateRegistry(store, (r) => approve(r, "estrellas", w.codeOf("estrellas"), w.now()));
    return ticket;
  };
  const read = async (build: string, file: string) => {
    forgetIndexes();
    const res = await serveCommunity(new Request(`https://juegos.test/community/estrellas/${build}/${file}`, { headers: { host: "juegos.test", "sec-fetch-dest": "iframe" } }), {
      registry: w.registry(),
      removed: new Set(),
      store,
      origins: { hubOrigins: ["https://hub.test"], gamesOrigins: ["https://juegos.test"], gamesOrigin: "https://juegos.test" },
      hub: "https://hub.test",
      dev: false,
      spend: () => true,
    });
    return [res.status, await res.text()];
  };
  return { w, deps, store, put, ask, sign, send, publish, read, live: () => findEntry(w.registry(), "estrellas")!.live! };
}

const version = (body: string) => game({}, [GAME[0], { path: "js/main.js", bytes: text(body) }]);

beforeEach(forgetIndexes);

describe("cambiar un juego ya aprobado", () => {
  it("la versión publicada no da otro permiso, y su paquete no se borra al mandar otra", async () => {
    const a = attack();
    const made = await game();
    await a.publish(made);
    const pack = a.live().pack;
    a.w.wait(24 * 3600_000);

    expect(await a.ask(made, 1_000_000), "no hay nada que subir").toBeNull();
    expect((await submitPack({ slug: "estrellas", key: KEY }, a.deps)).live).toMatchObject({ version: 1, build: made.build });

    const second = await version("document.title = 'v2';");
    a.sign(second);
    await a.ask(second);
    expect(a.w.packs.has(pack), "lo publicado sigue en Blob").toBe(true);
    expect(await a.read(made.build, "js/main.js")).toEqual([200, "document.title = 'hola';"]);
  });

  it("un permiso guardado de antes de la aprobación no escribe donde está el juego", async () => {
    const a = attack();
    const made = await game();
    const ticket = await a.publish(made);
    expect(() => a.put(ticket.token, text("SIN_REVISAR()"))).toThrow("ya existe");
    // Ni retirándolo y volviendo a mandar lo mismo: el lugar nuevo es otro.
    a.w.chain.retire("estrellas");
    await retireGame({ slug: "estrellas" }, a.deps);
    a.put(ticket.token, text("SIN_REVISAR()"));
    a.sign(made);
    const again = await a.ask(made);
    expect(again!.pathname).not.toBe(ticket.pathname);
    expect(findEntry(a.w.registry(), "estrellas")!.candidate!.pack).toBe(again!.pathname);
  });

  it("dos reservas de lo mismo nunca comparten lugar", async () => {
    const a = attack();
    const made = await game();
    a.sign(made);
    const first = await a.ask(made);
    expect((await a.ask(made))!.pathname, "un reintento enseguida sigue con el suyo").toBe(first!.pathname);
    // Más tarde el permiso podría vencer después que la reserva: ahí es una reserva nueva.
    a.w.wait(RESERVATION_MS - TICKET_MS);
    const later = await a.ask(made);
    expect(later!.pathname).not.toBe(first!.pathname);
    expect(packPath("estrellas", 1, made.build, "a")).not.toBe(packPath("estrellas", 1, made.build, "b"));
  });

  it("ningún cambio borra un paquete que otra versión usa, aunque lo pida", async () => {
    const a = attack();
    await a.publish(await game());
    const pack = a.live().pack;
    await updateRegistry(a.store, (r) => ({ registry: { ...r, updatedAt: "x" }, drop: [pack] }));
    expect(a.w.packs.has(pack)).toBe(true);
  });

  it("aprobar o rechazar una versión nueva deja siempre un juego con sus archivos", async () => {
    for (const op of ["approve", "reject"] as const) {
      const a = attack();
      const [first, second] = [await game(), await version("document.title = 'v2';")];
      await a.publish(first);
      await a.send(second);
      const code = a.w.codeOf("estrellas");
      await updateRegistry(a.store, (r) => (op === "approve" ? approve(r, "estrellas", code, a.w.now()) : reject(r, "estrellas", code, "No abre", a.w.now())));
      expect(published(a.w.registry())).toHaveLength(1);
      expect([...a.w.packs.keys()], op).toEqual([a.live().pack]);
      expect((await a.read(a.live().build, "js/main.js"))[0]).toBe(200);
    }
  });
});

describe("cambiar la ficha entre la revisión y la aprobación", () => {
  it("el código de lo revisado no aprueba el mismo build con otra ficha", async () => {
    const a = attack();
    await a.send(await game({ title: "Estrellas" }));
    const seen = a.w.codeOf("estrellas");
    a.w.wait(60_000);
    const swapped = await game({ title: "Otra cosa", authorUrl: "https://otro.example/" });
    await a.send(swapped);
    expect(await codeOf(() => updateRegistry(a.store, (r) => approve(r, "estrellas", seen, a.w.now())))).toBe("changed");
    expect(await codeOf(() => updateRegistry(a.store, (r) => reject(r, "estrellas", seen, "no", a.w.now())))).toBe("changed");
    expect(await servedGames(a.deps)).toEqual([]);
    // Ni firmando de nuevo la ficha que se vio: es otra versión.
    await a.send(await game({ title: "Estrellas" }));
    expect(a.w.codeOf("estrellas")).not.toBe(seen);
    expect(await codeOf(() => updateRegistry(a.store, (r) => approve(r, "estrellas", seen, a.w.now())))).toBe("changed");
  });
});

describe("gastar lecturas de Blob por gusto", () => {
  it("con la recepción cerrada, lo que no existe se contesta sin leer Blob ni la red", async () => {
    const w = world({ uploads: false });
    const made = await game();
    const deps = {
      ...w.deps,
      store: { ...w.store, read: async () => expect.unreachable("leyó Blob") },
      peek: async () => expect.unreachable("volvió a leer el registro"),
      release: async () => expect.unreachable("consultó la red"),
    };
    expect(await codeOf(() => requestUpload({ meta: made.meta, key: KEY, bytes: made.bytes.length }, deps))).toBe("closed");
    expect(await codeOf(() => submitPack({ slug: "estrellas", key: KEY }, deps))).toBe("not_found");
    expect(await codeOf(() => reportGame({ slug: "estrellas", reason: "scam" }, deps))).toBe("not_found");
    expect(await studioStatus({ author: ANA, keys: { estrellas: KEY } }, deps)).toEqual({ open: false, games: [] });
  });

  it("abierta, el estado se vuelve a leer sólo para quien puede tener algo", async () => {
    const w = world();
    let fresh = 0;
    const deps = { ...w.deps, peek: async () => (fresh++, w.registry()) };
    await studioStatus({ author: ANA, keys: {} }, deps);
    await studioStatus({ author: ANA, keys: { "../x": KEY, estrellas: "no es una clave" } }, deps);
    expect(fresh).toBe(0);
    await studioStatus({ author: ANA, keys: { estrellas: KEY } }, deps);
    expect(fresh, "dice que lo acaba de mandar").toBe(1);
    await updateRegistry(w.store, (r) => setSwitch(r, "uploads", false, w.now()));
    expect(await codeOf(() => requestUpload({ meta: "x", key: KEY, bytes: 1 }, deps))).toBe("bad_request");
  });
});
