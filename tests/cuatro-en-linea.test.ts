import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { JSDOM, VirtualConsole } from "jsdom";
import { afterEach, describe, expect, it, vi } from "vitest";

/** Cuatro en línea: las reglas, la máquina y la pantalla, tal como se sirven. */
const ROOT = path.resolve(import.meta.dirname, "..");
const BUILD = path.join(ROOT, "public/games/cuatro-en-linea");
const EXTRA = path.join(ROOT, "ports/web-imports/extra");
const SCRIPTS = ["rules.js", "machine.js", "game.js"];

type State = { cells: number[]; turn: number; last: number; line: number[] | null; winner: number; over: boolean };
type Rules = { LINES: number[][]; replay: (moves: number[], first?: number) => State | null };
type Machine = { LEVELS: Record<string, unknown>; choose: (cells: number[], player: number, level: string, random?: () => number) => number };
type Saved = { mode: string; level: string; first: number; moves: number[] };

const opened: JSDOM[] = [];
afterEach(() => {
  vi.useRealTimers();
  for (const dom of opened.splice(0)) dom.window.close();
});

function open({ lang = "es", saved = {} }: { lang?: string; saved?: Record<string, unknown> } = {}) {
  vi.useFakeTimers();
  const errors: string[] = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on("jsdomError", (error) => errors.push(String(error)));
  const html = readFileSync(path.join(BUILD, "index.html"), "utf8").replace(/<script[^>]*><\/script>/g, "");
  const dom = new JSDOM(html, { url: `https://hub.test/games/cuatro-en-linea/index.html?lang=${lang}`, runScripts: "outside-only", virtualConsole });
  opened.push(dom);
  const { window } = dom;
  for (const [key, value] of Object.entries(saved)) window.localStorage.setItem(`c4:${key}`, JSON.stringify(value));
  // Los relojes de la página son los del test: la máquina "piensa" cuando se lo decimos.
  window.setTimeout = ((fn: () => void, ms: number) => setTimeout(fn, ms)) as unknown as typeof window.setTimeout;
  window.clearTimeout = ((id: number) => clearTimeout(id)) as typeof window.clearTimeout;
  for (const file of SCRIPTS) window.eval(readFileSync(path.join(BUILD, file), "utf8"));
  const $ = (id: string) => window.document.getElementById(id)!;
  return {
    errors,
    $,
    press: (key: string) => window.document.dispatchEvent(new window.KeyboardEvent("keydown", { key })),
    drop: (column: number) => ($("columns").children[column] as HTMLElement).click(),
    choose: (group: string, value: string) => ($(group).querySelector(`[data-value="${value}"]`) as HTMLElement).click(),
    think: () => vi.advanceTimersByTime(1000),
    discs: () => $("discs").querySelectorAll(".disc:not(.ghost)").length,
    status: () => $("status").textContent,
    game: () => JSON.parse(window.localStorage.getItem("c4:game")!) as Saved,
    stored: (key: string) => JSON.parse(window.localStorage.getItem(`c4:${key}`)!),
    rules: (window as unknown as { C4Rules: Rules }).C4Rules,
    machine: (window as unknown as { C4Machine: Machine }).C4Machine,
  };
}

describe("lo que se sirve", () => {
  it("los archivos propios de cada juego alojado son los de ports/web-imports/extra", () => {
    for (const id of readdirSync(EXTRA)) {
      const files = readdirSync(path.join(EXTRA, id), { recursive: true, withFileTypes: true }).filter((f) => f.isFile());
      expect(files.length, id).toBeGreaterThan(0);
      for (const file of files) {
        const source = path.join(file.parentPath, file.name);
        const relative = path.relative(path.join(EXTRA, id), source);
        // La receta de 2048 arma index.html con body.html: ése no viaja suelto.
        if (id === "2048" && relative === "body.html") continue;
        expect(readFileSync(path.join(ROOT, "public/games", id, relative), "utf8"), `${id}/${relative}`).toBe(readFileSync(source, "utf8"));
      }
    }
  });
});

describe("reglas", () => {
  it("son 69 líneas, y gana quien completa una en cualquier sentido", () => {
    const { rules } = open();
    expect(rules.LINES).toHaveLength(69);
    const wins: [string, number[]][] = [
      ["vertical", [0, 1, 0, 1, 0, 1, 0]],
      ["horizontal", [0, 0, 1, 1, 2, 2, 3]],
      ["diagonal que sube", [0, 1, 1, 2, 2, 3, 2, 3, 3, 6, 3]],
      ["diagonal que baja", [6, 5, 5, 4, 4, 3, 4, 3, 3, 0, 3]],
    ];
    for (const [name, moves] of wins) {
      expect(rules.replay(moves.slice(0, -1))!.over, name).toBe(false);
      const end = rules.replay(moves)!;
      expect(end.winner, name).toBe(1);
      expect(end.line, name).toHaveLength(4);
    }
  });

  it("no acepta una columna llena, una que no existe ni jugar después de ganar", () => {
    const { rules } = open();
    expect(rules.replay([0, 0, 0, 0, 0, 0])).not.toBeNull();
    expect(rules.replay([0, 0, 0, 0, 0, 0, 0])).toBeNull();
    for (const bad of [7, -1, 1.5]) expect(rules.replay([bad]), String(bad)).toBeNull();
    expect(rules.replay([0, 1, 0, 1, 0, 1, 0, 1])).toBeNull();
  });
});

describe("la máquina", () => {
  it("gana cuando puede y tapa cuando tiene que tapar, en normal y en difícil", () => {
    const { rules, machine } = open();
    for (const level of ["normal", "hard"]) {
      expect(machine.choose(rules.replay([0, 6, 0, 6, 0, 6, 1])!.cells, 2, level), `${level}: gana`).toBe(6);
      expect(machine.choose(rules.replay([0, 3, 0, 4, 0])!.cells, 2, level), `${level}: tapa`).toBe(0);
    }
  });

  it("la fácil, aun distraída, no deja pasar la jugada con la que gana", () => {
    const { rules, machine } = open();
    expect(machine.choose(rules.replay([0, 6, 0, 6, 1, 6, 1])!.cells, 2, "easy", () => 0)).toBe(6);
  });

  it("siempre elige una columna con lugar y no toca el tablero que recibe", () => {
    const { rules, machine } = open();
    const cells = rules.replay([3, 3, 3, 3, 3, 3])!.cells;
    const before = [...cells];
    for (const level of Object.keys(machine.LEVELS)) expect(machine.choose(cells, 1, level), level).not.toBe(3);
    expect(cells).toEqual(before);
  });
});

describe("la pantalla", () => {
  it("se abre jugando: un toque suelta la ficha y la máquina contesta", () => {
    const page = open();
    expect(page.discs()).toBe(0);
    page.drop(3);
    expect(page.discs()).toBe(1);
    // Mientras piensa, otro toque no juega por ella.
    page.drop(2);
    expect(page.discs()).toBe(1);
    page.think();
    expect(page.discs()).toBe(2);
    expect(page.status()).toMatch(/^La máquina jugó en la [1-7]\. Te toca\.$/);
    expect(page.errors).toEqual([]);
  });

  it("está entera en el idioma del hub", () => {
    const es = open();
    expect(es.$("again").textContent).toBe("Partida nueva");
    const en = open({ lang: "en" });
    expect(en.$("app").textContent).not.toMatch(/[¡¿áéíóúñ]|máquina|partida/i);
    expect(en.status()).toContain("Pick a column");
    expect(en.$("columns").children[0].getAttribute("aria-label")).toBe("Column 1: empty");
  });

  it("de a dos: gana la roja, se marca la línea y la siguiente la empieza la azul", () => {
    const page = open();
    page.choose("modes", "two");
    for (const key of ["1", "2", "1", "2", "1", "2", "1"]) page.press(key);
    expect(page.status()).toBe("Ganó la roja.");
    expect(page.$("marks").querySelectorAll(".won")).toHaveLength(4);
    expect(page.$("again").textContent).toBe("Jugar otra");
    page.press("3");
    expect(page.discs()).toBe(7);
    page.$("again").click();
    expect(page.discs()).toBe(0);
    expect(page.status()).toBe("Juega la azul.");
  });

  it("suma la racha del nivel una sola vez y la guarda", () => {
    const page = open({ saved: { mode: "machine", level: "easy", game: { mode: "machine", level: "easy", first: 1, moves: [0, 6, 0, 6, 0, 5] } } });
    expect(page.discs()).toBe(6);
    page.drop(0);
    expect(page.status()).toBe("¡Cuatro en línea! Ganaste.");
    expect(page.$("streak").textContent).toBe("Racha: 1. La mejor: 1");
    expect(page.stored("streaks").easy).toEqual({ now: 1, best: 1 });
  });

  it("deshace en fácil la jugada propia y la de la máquina; en difícil no se puede", () => {
    const page = open();
    page.drop(3);
    page.think();
    page.$("undo").click();
    expect(page.discs()).toBe(0);
    page.choose("levels", "hard");
    expect(page.$("undo").hidden).toBe(true);
  });

  it("sigue la partida que quedó, y si lo guardado no se entiende empieza otra", () => {
    const page = open({ saved: { mode: "two", game: { mode: "two", level: "easy", first: 2, moves: [3, 3, 4] } } });
    expect(page.discs()).toBe(3);
    expect(page.status()).toBe("Juega la roja.");
    for (const moves of [[9], "3,3", [0, 0, 0, 0, 0, 0, 0]]) {
      const broken = open({ saved: { mode: "two", level: "nada", streaks: 7, game: { mode: "two", level: "easy", first: 1, moves } } });
      expect(broken.discs(), JSON.stringify(moves)).toBe(0);
      expect(broken.errors).toEqual([]);
    }
  });
});
