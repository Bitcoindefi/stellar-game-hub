import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { JSDOM, VirtualConsole } from "jsdom";
import { afterEach, describe, expect, it, vi } from "vitest";

/** Rompecabezas: los textos y la pantalla que el hub le suma a cada uno, tal como se sirven. */
const ROOT = path.resolve(import.meta.dirname, "..");
const BUILD = path.join(ROOT, "public/games/rompecabezas");
const EXTRA = path.join(ROOT, "ports/web-imports/extra/rompecabezas");
const PAGES = readdirSync(path.join(BUILD, "js")).filter((f) => f.endsWith(".html")).map((f) => f.slice(0, -5));
const read = (file: string) => readFileSync(path.join(BUILD, file), "utf8");

type Puzzle = { es: string[]; en: string[]; modes?: [number, string, string][]; keys?: string };
type Hub = { list: Record<string, Puzzle>; groups: { es: string; en: string; ids: string[] }[]; ui: Record<string, string>; translate: (text: string) => string };

const opened: JSDOM[] = [];
afterEach(() => {
  vi.useRealTimers();
  for (const dom of opened.splice(0)) dom.window.close();
});

/** Abre la página como el navegador, sin el rompecabezas en sí, que es WebAssembly. */
function open(file: string, { lang = "es", desc = "" } = {}) {
  vi.useFakeTimers();
  const errors: string[] = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on("jsdomError", (error) => errors.push(String(error)));
  const html = read(file).replace(/<script[^>]*><\/script>/g, "").replace('id="permalink-desc"', `id="permalink-desc" href="${desc}"`);
  const dom = new JSDOM(html, { url: `https://hub.test/games/rompecabezas/${file}?lang=${lang}`, runScripts: "outside-only", virtualConsole });
  opened.push(dom);
  const { window } = dom;
  window.matchMedia = (() => ({ matches: false })) as unknown as typeof window.matchMedia;
  window.setTimeout = ((fn: () => void, ms: number) => setTimeout(fn, ms)) as unknown as typeof window.setTimeout;
  window.clearTimeout = ((id: number) => clearTimeout(id)) as typeof window.clearTimeout;
  for (const script of file === "index.html" ? ["hub/texts.js", "hub/index.js"] : ["hub/texts.js", "hub/play.js"]) window.eval(read(script));
  return { window, document: window.document, errors, hub: (window as unknown as { HubPuzzles: Hub }).HubPuzzles };
}

describe("los textos", () => {
  it("cada rompecabezas del build está en un grupo, con nombre y una línea en los dos idiomas, reglas en español y su dibujo", () => {
    const { hub } = open("index.html");
    expect(PAGES).toHaveLength(40);
    expect(Object.keys(hub.list).sort()).toEqual([...PAGES].sort());
    expect(hub.groups.flatMap((g) => g.ids).sort()).toEqual([...PAGES].sort());
    for (const [id, puzzle] of Object.entries(hub.list)) {
      expect(puzzle.es.filter(Boolean), id).toHaveLength(3);
      expect(puzzle.en.filter(Boolean), id).toHaveLength(2);
      expect(read(`js/${id}.html`), id).toContain(`<title>${puzzle.en[0]}, from Simon Tatham`);
      for (const mode of puzzle.modes ?? []) expect([0, 1, 2], id).toContain(mode[0]);
      expect(existsSync(path.join(BUILD, `hub/tableros/${id}.webp`)), id).toBe(true);
    }
  });

  it("traduce lo que escribe el juego y deja igual lo que no conoce", () => {
    const es = open("index.html").hub;
    expect(es.translate("9x9, 10 mines, Squares")).toBe("9x9, 10 minas, Cuadrados");
    expect(es.translate("COMPLETED! Moves: 12")).toBe("¡Resuelto! Jugadas: 12");
    expect(es.translate("7x7 Floret")).toBe("7x7 Floret");
    expect(open("index.html", { lang: "en" }).hub.translate("Moves: 12")).toBe("Moves: 12");
  });

  it("el build trae los mismos archivos propios que ports/", () => {
    const own = readdirSync(EXTRA, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => path.relative(EXTRA, path.join(f.parentPath, f.name)));
    expect(own.length).toBeGreaterThan(45);
    for (const file of own) expect(readFileSync(path.join(BUILD, file)).equals(readFileSync(path.join(EXTRA, file))), file).toBe(true);
  });
});

describe("el índice", () => {
  it("muestra los cuarenta en el idioma del hub y se lo pasa a cada uno", () => {
    for (const lang of ["es", "en"]) {
      const { document, errors } = open("index.html", { lang });
      const links = [...document.querySelectorAll<HTMLAnchorElement>("main li a")];
      expect(links).toHaveLength(40);
      for (const link of links) expect(link.getAttribute("href")).toMatch(new RegExp(`^js/\\w+\\.html\\?lang=${lang}$`));
      expect(document.querySelector("h2")!.textContent).toBe(lang === "es" ? "Para empezar" : "Start here");
      expect(errors).toEqual([]);
    }
  });

  it("arriba de todo ofrece seguir los empezados, el último primero", () => {
    const { window, document } = open("index.html");
    window.localStorage.setItem("partida:net", JSON.stringify({ at: 1, started: true, save: "x" }));
    window.localStorage.setItem("partida:solo", JSON.stringify({ at: 2, started: true, save: "x" }));
    window.localStorage.setItem("partida:mines", JSON.stringify({ at: 3, started: false, save: "x" }));
    window.localStorage.setItem("partida:map", "roto");
    window.eval(read("hub/index.js"));
    const section = document.querySelector("section")!;
    expect(section.querySelector("h2")!.textContent).toBe("Seguí donde quedaste");
    expect([...section.querySelectorAll("b")].map((b) => b.textContent)).toEqual(["Sudoku", "Red"]);
  });
});

describe("la pantalla de cada rompecabezas", () => {
  it("se arma en los cuarenta y le deja al juego los elementos que busca", () => {
    for (const id of PAGES)
      for (const lang of ["es", "en"]) {
        const { window, document, errors, hub } = open(`js/${id}.html`, { lang });
        const where = `${id} ${lang}`;
        for (const need of ["puzzle", "puzzlecanvas", "puzzlecanvascontain", "gamemenu", "gametype", "new", "restart", "undo", "redo", "solve", "specific", "random", "prefs", "permalink-desc", "permalink-seed"])
          expect(document.querySelectorAll(`#${need}`), `${where}: ${need}`).toHaveLength(1);
        expect(document.getElementById("gametype")!.closest("#gamemenu li"), where).not.toBeNull();
        expect(document.querySelector("h1")!.textContent, where).toBe(hub.list[id][lang as "es" | "en"][0]);
        expect(document.querySelector(".text")!.textContent!.trim().length, where).toBeGreaterThan(40);
        expect(document.querySelector(".back")!.getAttribute("href"), where).toBe(`../index.html?lang=${lang}`);
        expect(document.querySelectorAll(".modes button"), where).toHaveLength(hub.list[id].modes?.length ?? 0);
        expect(errors, where).toEqual([]);
        window.close();
      }
  });

  it("los que se escriben traen sus números, según el tamaño del tablero", () => {
    const keys = (file: string, desc: string) => [...open(file, { desc }).document.querySelectorAll(".keys button:not(.erase)")].map((b) => b.textContent);
    expect(keys("js/solo.html", "#2x3:abc")).toEqual(["1", "2", "3", "4", "5", "6"]);
    expect(keys("js/solo.html", "#9j:abc")).toHaveLength(9);
    expect(keys("js/solo.html", "#3x4:abc").slice(-3)).toEqual(["A", "B", "C"]);
    expect(keys("js/towers.html", "#5:1/2")).toHaveLength(5);
    expect(keys("js/filling.html", "#9x7:abc")).toHaveLength(9);
    expect(keys("js/undead.html", "#4x4:abc")).toEqual(["Fantasma", "Vampiro", "Zombi"]);
    expect(keys("js/net.html", "#5x5:abc")).toEqual([]);
  });

  /** Los botones del mouse que le llegan al juego por cada gesto del dedo. */
  function touch(id: string, gesture: (send: (type: string, x: number, y: number) => void, document: Document) => void) {
    const { window, document } = open(`js/${id}.html`);
    const canvas = document.getElementById("puzzlecanvas")!;
    const got: string[] = [];
    for (const type of ["mousedown", "mousemove", "mouseup"]) canvas.addEventListener(type, (e) => got.push(`${type} ${(e as MouseEvent).button} ${(e as MouseEvent).clientX}`));
    gesture((type, x, y) => {
      const event = new window.MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y });
      Object.assign(event, { pointerId: 1, pointerType: "touch" });
      canvas.dispatchEvent(event);
    }, document);
    return got;
  }

  it("un toque es el clic común; el largo, el derecho; y los botones de abajo lo cambian", () => {
    expect(touch("mines", (send) => { send("pointerdown", 5, 5); send("pointerup", 5, 5); })).toEqual(["mousedown 0 5", "mouseup 0 5"]);
    expect(touch("mines", (send) => { send("pointerdown", 5, 5); vi.advanceTimersByTime(500); send("pointerup", 5, 5); })).toEqual(["mousedown 2 5", "mouseup 2 5"]);
    expect(touch("mines", (send, document) => { document.querySelectorAll<HTMLButtonElement>(".modes button")[1].click(); send("pointerdown", 5, 5); send("pointerup", 5, 5); })).toEqual(["mousedown 2 5", "mouseup 2 5"]);
  });

  it("arrastrar llega entero, desde donde se apoyó el dedo, y si el sistema corta el toque no juega", () => {
    expect(touch("bridges", (send) => { send("pointerdown", 5, 5); send("pointermove", 8, 5); send("pointermove", 40, 5); send("pointerup", 60, 5); })).toEqual(["mousedown 0 5", "mousemove 0 40", "mouseup 0 60"]);
    expect(touch("untangle", (send) => { send("pointerdown", 5, 5); vi.advanceTimersByTime(900); send("pointermove", 30, 5); send("pointerup", 30, 5); })).toEqual(["mousedown 0 5", "mousemove 0 30", "mouseup 0 30"]);
    expect(touch("mines", (send) => { send("pointerdown", 5, 5); send("pointercancel", 5, 5); })).toEqual([]);
  });
});
