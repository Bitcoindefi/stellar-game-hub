import { readFileSync } from "node:fs";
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

  it("si el storage anda (origen de juegos separado) no toca nada", () => {
    const store = new Map<string, string>();
    const real = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    };
    const XHR = class extends FakeXHR {};
    const original = XHR.prototype.setRequestHeader;
    const win: FakeWindow = { origin: "https://juegos.example", localStorage: real, sessionStorage: real, XMLHttpRequest: XHR };
    const doc = { cookie: "" };
    run(win, doc);
    expect(win.__sghHostedShim).toEqual([]);
    expect(win.localStorage).toBe(real);
    expect(XHR.prototype.setRequestHeader).toBe(original);
    expect(store.size).toBe(0);
  });
});
