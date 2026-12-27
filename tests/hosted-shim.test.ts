import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * public/sdk/hosted-shim.js va primero en cada build alojado. Acá se corre
 * contra una ventana falsa: una con origen opaco (todo el storage tira
 * SecurityError) y otra donde el storage anda.
 */
const SRC = readFileSync(path.resolve(import.meta.dirname, "..", "public", "sdk", "hosted-shim.js"), "utf8");

type FakeWindow = Record<string, unknown> & { __sghHostedShim?: string[] };

function run(win: FakeWindow, doc: object) {
  new Function("window", "document", SRC)(win, doc);
}

function securityError(): never {
  throw new Error("SecurityError: The document is sandboxed and lacks the 'allow-same-origin' flag.");
}

class FakeXHR {
  headers: [string, string][] = [];
  setRequestHeader(name: string, value: string) {
    this.headers.push([name, value]);
  }
}

function opaqueWindow() {
  const win: FakeWindow = { origin: "null", XMLHttpRequest: class extends FakeXHR {} };
  Object.defineProperty(win, "localStorage", { get: securityError, configurable: true });
  Object.defineProperty(win, "sessionStorage", { get: securityError, configurable: true });
  const doc = {};
  Object.defineProperty(doc, "cookie", { get: securityError, set: securityError, configurable: true });
  return { win, doc };
}

describe("compatibilidad de builds alojados con origen opaco", () => {
  it("con origen opaco pone localStorage, sessionStorage y cookies en memoria", () => {
    const { win, doc } = opaqueWindow();
    run(win, doc);
    expect(win.__sghHostedShim).toEqual(["localStorage", "sessionStorage", "cookie", "x-requested-with"]);

    const ls = win.localStorage as Storage & Record<string, string | undefined>;
    ls.setItem("saveState", "{}");
    expect(ls.getItem("saveState")).toBe("{}");
    expect(ls.getItem("nada")).toBeNull();
    // Escritura y lectura como propiedad, como hace A Dark Room.
    ls.gameState = JSON.stringify({ fire: 1 });
    expect(ls.getItem("gameState")).toBe('{"fire":1}');
    expect(ls.gameState).toBe('{"fire":1}');
    expect(ls.length).toBe(2);
    expect(ls.key(0)).toBe("saveState");
    expect("gameState" in ls).toBe(true);
    ls.removeItem("saveState");
    expect(ls.length).toBe(1);
    ls.clear();
    expect(ls.length).toBe(0);
    // Los valores se guardan como texto, igual que en un Storage de verdad.
    ls.setItem("n", 5 as unknown as string);
    expect(ls.getItem("n")).toBe("5");

    const d = doc as { cookie: string };
    d.cookie = "cookielaw=informed; expires=Fri, 31 Dec 2027 23:59:59 GMT; path=/";
    d.cookie = "otra=1";
    expect(d.cookie).toBe("cookielaw=informed; otra=1");
    d.cookie = "otra=; max-age=0";
    expect(d.cookie).toBe("cookielaw=informed");
  });

  describe("un juego de la comunidad guarda en el marco que lo contiene", () => {
    function framed(name: string) {
      const { win, doc } = opaqueWindow();
      const sent: { type: string; data: Record<string, string> }[] = [];
      const timers: (() => void)[] = [];
      const listeners: Record<string, () => void> = {};
      Object.assign(win, {
        name,
        parent: { postMessage: (message: (typeof sent)[number]) => sent.push(structuredClone(message)) },
        setTimeout: (work: () => void) => timers.push(work),
        clearTimeout: (n: number) => (timers[n - 1] = () => {}),
        addEventListener: (type: string, work: () => void) => (listeners[type] = work),
      });
      run(win, doc);
      return { win, sent, timers, listeners, ls: win.localStorage as Storage & Record<string, string | undefined> };
    }

    it("arranca con lo guardado y avisa los cambios, juntos", () => {
      const { win, ls, sent, timers } = framed('sgh-save:{"mejor":"7","raro":3}');
      expect(win.__sghHostedShim![0]).toBe("localStorage:frame");
      expect(ls.getItem("mejor"), "en el acto, sin esperar un mensaje").toBe("7");
      expect(ls.getItem("raro"), "sólo textos").toBeNull();
      ls.setItem("mejor", "8");
      ls.nivel = "2";
      expect(sent).toEqual([]);
      expect(timers).toHaveLength(1);
      timers[0]();
      expect(sent).toEqual([{ type: "sgh:save", data: { mejor: "8", nivel: "2" } }]);
      expect(win.name, "si se recarga solo, no pierde nada").toBe('sgh-save:{"mejor":"8","nivel":"2"}');
    });

    it("lo último no se pierde al cerrar", () => {
      const { ls, sent, listeners } = framed("sgh-save:{}");
      ls.setItem("a", "1");
      listeners.pagehide();
      expect(sent).toHaveLength(1);
      listeners.pagehide();
      expect(sent).toHaveLength(1);
    });

    it("sin el marco, o con algo roto, queda en memoria y no manda nada", () => {
      for (const name of ["", "otra-cosa", "sgh-save:{roto"]) {
        const { win, ls, sent, timers } = framed(name);
        ls.setItem("a", "1");
        expect(ls.getItem("a")).toBe("1");
        expect(win.__sghHostedShim![0], name).toBe("localStorage");
        expect([timers.length, sent.length]).toEqual([0, 0]);
      }
    });
  });

  it("con origen opaco no manda X-Requested-With, que fuerza un preflight CORS", () => {
    const { win, doc } = opaqueWindow();
    run(win, doc);
    const xhr = new (win.XMLHttpRequest as typeof FakeXHR)();
    xhr.setRequestHeader("X-Requested-With", "XMLHttpRequest");
    xhr.setRequestHeader("Accept", "application/json");
    expect(xhr.headers).toEqual([["Accept", "application/json"]]);
  });

  it("con origen opaco arma los Worker desde un blob que importa el script", () => {
    const { win, doc } = opaqueWindow();
    const made: { url: string; options?: object }[] = [];
    class FakeWorker {
      constructor(url: string, options?: object) {
        made.push({ url, options });
      }
    }
    const blobs: string[] = [];
    win.Worker = FakeWorker;
    win.Blob = class {
      constructor(parts: string[]) {
        blobs.push(parts.join(""));
      }
    };
    win.URL = Object.assign(function (u: string, base: string) {
      return new URL(u, base);
    }, { createObjectURL: () => "blob:null/1" });
    (doc as { baseURI?: string }).baseURI = "http://hub.example/games/evolve/index.html";
    run(win, doc);
    expect(win.__sghHostedShim).toContain("worker");
    const w = new (win.Worker as typeof FakeWorker)("evolve/evolve.js");
    expect(w).toBeInstanceOf(FakeWorker);
    expect(blobs).toEqual(['importScripts("http://hub.example/games/evolve/evolve/evolve.js");']);
    expect(made[0].url).toBe("blob:null/1");
    // Un worker de módulo no se puede armar así: se deja como está.
    new (win.Worker as typeof FakeWorker)("m.js", { type: "module" });
    expect(made[1]).toEqual({ url: "m.js", options: { type: "module" } });
  });

  it("los dos storages no se mezclan", () => {
    const { win, doc } = opaqueWindow();
    run(win, doc);
    (win.localStorage as Storage).setItem("a", "1");
    expect((win.sessionStorage as Storage).getItem("a")).toBeNull();
  });

  it("si el storage anda (origen de juegos separado) usa ése, sin tocar los pedidos ni las cookies", () => {
    const store = new Map<string, string>();
    const XHR = class extends FakeXHR {};
    const original = XHR.prototype.setRequestHeader;
    const win = gamesOriginWindow(store, "/games/2048/index.html", { XMLHttpRequest: XHR });
    const doc = { cookie: "" };
    run(win, doc);
    expect(win.__sghHostedShim).toEqual(["localStorage:scoped", "sessionStorage:scoped"]);
    expect(XHR.prototype.setRequestHeader).toBe(original);
    // El probe no escribe nada.
    expect(store.size).toBe(0);
    (win.localStorage as Storage).setItem("bestScore", "2048");
    expect(store.get("game:2048:bestScore")).toBe("2048");
  });
});

/** Un Storage de verdad sobre un Map, con length y key(). */
function fakeStorage(store: Map<string, string>, opts: { quota?: number } = {}) {
  return {
    get length() {
      return store.size;
    },
    key: (i: number) => [...store.keys()][i] ?? null,
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (opts.quota !== undefined && store.size >= opts.quota) {
        throw Object.assign(new Error("QuotaExceededError: the quota has been exceeded."), { name: "QuotaExceededError" });
      }
      store.set(k, String(v));
    },
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
  };
}

function gamesOriginWindow(store: Map<string, string>, pathname: string, extra: Record<string, unknown> = {}, opts: { quota?: number } = {}) {
  const win: FakeWindow = {
    origin: "https://juegos.example",
    location: { pathname, href: `https://juegos.example${pathname}` },
    localStorage: fakeStorage(store, opts),
    sessionStorage: fakeStorage(new Map(), opts),
    ...extra,
  };
  return win;
}

describe("cada juego con su propio storage en el origen de juegos", () => {
  it("clear() en un juego no borra las partidas de otro, y cada uno ve sólo sus claves", () => {
    // Un solo localStorage para todo el origen de juegos, como en el navegador.
    const shared = new Map<string, string>();
    const evolve = gamesOriginWindow(shared, "/games/evolve/index.html");
    const adr = gamesOriginWindow(shared, "/games/a-dark-room/index.html");
    run(evolve, { cookie: "" });
    run(adr, { cookie: "" });
    const evolveLs = evolve.localStorage as Storage & Record<string, string | undefined>;
    const adrLs = adr.localStorage as Storage & Record<string, string | undefined>;

    evolveLs.setItem("evolved", "{\"year\":500}");
    adrLs.gameState = "{\"fire\":1}";
    adrLs.setItem("prestige", "3");
    expect([...shared.keys()].sort()).toEqual(["game:a-dark-room:gameState", "game:a-dark-room:prestige", "game:evolve:evolved"]);

    expect(adrLs.length).toBe(2);
    expect(Object.keys(adrLs).sort()).toEqual(["gameState", "prestige"]);
    expect(evolveLs.getItem("gameState")).toBeNull();
    expect(evolveLs.key(0)).toBe("evolved");

    // A Dark Room al reiniciar: localStorage.clear().
    adrLs.clear();
    expect(adrLs.length).toBe(0);
    expect(evolveLs.getItem("evolved")).toBe("{\"year\":500}");
    expect([...shared.keys()]).toEqual(["game:evolve:evolved"]);
  });

  it("las páginas de un mismo juego (índice y rompecabezas) comparten su espacio", () => {
    const shared = new Map<string, string>();
    const index = gamesOriginWindow(shared, "/games/rompecabezas/index.html");
    const mines = gamesOriginWindow(shared, "/games/rompecabezas/js/mines.html");
    run(index, { cookie: "" });
    run(mines, { cookie: "" });
    (mines.localStorage as Storage).setItem("prefs", "dark");
    expect((index.localStorage as Storage).getItem("prefs")).toBe("dark");
  });

  it("un storage lleno sigue siendo el de verdad: las partidas que ya estaban se ven", () => {
    const shared = new Map<string, string>([["game:evolve:evolved", "{\"year\":9000}"]]);
    const win = gamesOriginWindow(shared, "/games/evolve/index.html", {}, { quota: 1 });
    run(win, { cookie: "" });
    expect(win.__sghHostedShim).toContain("localStorage:scoped");
    const ls = win.localStorage as Storage;
    expect(ls.getItem("evolved")).toBe("{\"year\":9000}");
    // Guardar algo nuevo tira el error de cuota de siempre, para que el juego lo vea.
    expect(() => ls.setItem("otra", "x")).toThrow(/quota/i);
    expect(ls.getItem("evolved")).toBe("{\"year\":9000}");
  });

  it("si leer el storage tira SecurityError, va el storage en memoria", () => {
    const win = gamesOriginWindow(new Map(), "/games/2048/index.html");
    (win.localStorage as { getItem: () => never }).getItem = securityError;
    run(win, { cookie: "" });
    expect(win.__sghHostedShim).toContain("localStorage");
    expect(win.__sghHostedShim).toContain("sessionStorage:scoped");
    (win.localStorage as Storage).setItem("a", "1");
    expect((win.localStorage as Storage).getItem("a")).toBe("1");
  });
});

describe("links de un build alojado", () => {
  type Listener = (event: FakeClick) => void;
  type FakeClick = { button: number; defaultPrevented: boolean; target: unknown; preventDefault(): void };

  function framedWindow(pathname = "/games/evolve/index.html") {
    const posted: unknown[] = [];
    const opened: unknown[] = [];
    const listeners: Listener[] = [];
    const href = `https://stellargame.vercel.app${pathname}`;
    const win: FakeWindow = {
      origin: "null",
      location: { pathname, href },
      URL,
      parent: { postMessage: (m: unknown, target: string) => posted.push([m, target]) },
      open: (...args: unknown[]) => {
        opened.push(args);
        return null;
      },
    };
    const doc = {
      baseURI: href,
      cookie: "",
      addEventListener: (type: string, fn: Listener) => type === "click" && listeners.push(fn),
    };
    run(win, doc);
    const click = (attrs: Record<string, string>) => {
      const link = { getAttribute: (name: string) => attrs[name] ?? null };
      const event: FakeClick = {
        button: 0,
        defaultPrevented: false,
        target: { closest: () => link },
        preventDefault() {
          this.defaultPrevented = true;
        },
      };
      for (const fn of listeners) fn(event);
      return event.defaultPrevented;
    };
    return { win, posted, opened, click };
  }

  it("un link a otro sitio, o con target=_blank, se le pide al hub y no navega el iframe", () => {
    const { win, posted, click } = framedWindow();
    expect(win.__sghHostedShim).toContain("links");
    expect(click({ href: "https://github.com/pmotschmann/Evolve", target: "_blank" })).toBe(true);
    expect(click({ href: "https://neverball.org/" })).toBe(true);
    expect(click({ href: "wiki.html", target: "_blank" })).toBe(true);
    expect(posted).toEqual([
      [{ type: "sgh:open", url: "https://github.com/pmotschmann/Evolve" }, "*"],
      [{ type: "sgh:open", url: "https://neverball.org/" }, "*"],
      [{ type: "sgh:open", url: "https://stellargame.vercel.app/games/evolve/wiki.html" }, "*"],
    ]);
  });

  it("los links del mismo build, las anclas y los que no son web siguen como siempre", () => {
    const { posted, click } = framedWindow("/games/rompecabezas/js/mines.html");
    expect(click({ href: "../doc/mines.html#mines" })).toBe(false);
    expect(click({ href: "#" })).toBe(false);
    expect(click({ href: "mailto:a@b.c" })).toBe(false);
    expect(click({ href: "javascript:void(0)" })).toBe(false);
    expect(posted).toEqual([]);
  });

  it("window.open de una URL web también va al hub", () => {
    const { win, posted, opened } = framedWindow();
    expect((win.open as (u: string) => unknown)("https://www.reddit.com/r/EvolveIdle/")).toBeNull();
    expect(posted).toEqual([[{ type: "sgh:open", url: "https://www.reddit.com/r/EvolveIdle/" }, "*"]]);
    expect(opened).toEqual([]);
  });

  it("abierto directo (sin hub) no toca los links", () => {
    const win: FakeWindow = { origin: "null", location: { pathname: "/games/x/index.html", href: "https://h/games/x/index.html" }, URL };
    win.parent = win;
    run(win, { cookie: "", addEventListener: () => {} });
    expect(win.__sghHostedShim).not.toContain("links");
  });
});

/** Un IndexedDB falso: sólo los nombres, compartido por todo el origen. */
function fakeIndexedDB(names: Set<string>) {
  return {
    open(name: string, version?: number) {
      names.add(name);
      return { name, version };
    },
    deleteDatabase(name: string) {
      names.delete(name);
      return { name };
    },
    databases() {
      return Promise.resolve([...names].map((name) => ({ name, version: 1 })));
    },
  };
}

describe("cada juego con su propio IndexedDB en el origen de juegos", () => {
  it("open, deleteDatabase y databases() ven sólo las bases del juego", async () => {
    const shared = new Set<string>();
    const hex = gamesOriginWindow(new Map(), "/games/hex-a-hop/index.html", { indexedDB: fakeIndexedDB(shared) });
    const passage = gamesOriginWindow(new Map(), "/games/passage/index.html", { indexedDB: fakeIndexedDB(shared) });
    run(hex, { cookie: "" });
    run(passage, { cookie: "" });
    expect(hex.__sghHostedShim).toContain("indexedDB:scoped");

    type Idb = ReturnType<typeof fakeIndexedDB>;
    const hexDb = hex.indexedDB as Idb;
    const passageDb = passage.indexedDB as Idb;
    expect(hexDb.open("/home/web_user/.hex-a-hop", 21)).toEqual({ name: "game:hex-a-hop:/home/web_user/.hex-a-hop", version: 21 });
    passageDb.open("/settings");
    expect([...shared].sort()).toEqual(["game:hex-a-hop:/home/web_user/.hex-a-hop", "game:passage:/settings"]);

    expect(await hexDb.databases()).toEqual([{ name: "/home/web_user/.hex-a-hop", version: 1 }]);
    expect(await passageDb.databases()).toEqual([{ name: "/settings", version: 1 }]);

    // Un juego que borra "todas" sus bases no toca las de otro.
    for (const d of await passageDb.databases()) passageDb.deleteDatabase(d.name);
    passageDb.deleteDatabase("/home/web_user/.hex-a-hop");
    expect([...shared]).toEqual(["game:hex-a-hop:/home/web_user/.hex-a-hop"]);
  });

  it("sin indexedDB (o con origen opaco) no toca nada", () => {
    const { win, doc } = opaqueWindow();
    run(win, doc);
    expect(win.__sghHostedShim).not.toContain("indexedDB:scoped");
  });
});

describe("el manual de Rompecabezas", () => {
  it("cada página carga el shim antes que cualquier script, así sus links salen por el hub", () => {
    const dir = path.resolve(import.meta.dirname, "..", "public", "games", "rompecabezas", "doc");
    const pages = readdirSync(dir).filter((f) => f.endsWith(".html"));
    expect(pages.length).toBeGreaterThan(40);
    for (const page of pages) {
      const html = readFileSync(path.join(dir, page), "utf8");
      const shim = html.indexOf('<script src="/sdk/hosted-shim.js"></script>');
      expect(shim, page).toBeGreaterThan(-1);
      expect(html.indexOf("<script"), page).toBe(shim);
    }
  });
});
