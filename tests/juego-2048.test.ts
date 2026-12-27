import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { JSDOM, VirtualConsole } from "jsdom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { create, decodeMoves, encodeMoves, move, replay } from "@/lib/replay/engine-2048";
import { game as ficha } from "@/lib/games/fichas/2048";

/**
 * El 2048 del hub: que el build salga de su receta, y que el desafío diario
 * anote, retome, mande y vuelva a mostrar la misma partida que el motor
 * compartido da por buena.
 */
const ROOT = path.resolve(import.meta.dirname, "..");
const BUILD = path.join(ROOT, "public/games/2048");
const EXTRA = path.join(ROOT, "ports/web-imports/extra/2048");
/** Los vectores de prueba del contrato, si esta copia los tiene. */
const VECTORS = path.join(ROOT, "contracts/vectors/2048.json");
const read = (...parts: string[]) => readFileSync(path.join(...parts), "utf8");

const SEED = "9f".repeat(32);
const OTHER_SEED = "3c".repeat(32);
const DAY = 20_814;
const CLOSES_AT = (DAY + 1) * 86_400_000;
const PLAYER = `G${"A".repeat(55)}`;
const KEYS = ["ArrowUp", "ArrowRight", "ArrowDown", "ArrowLeft"];

type RunMessage = { day: number; moves: Uint8Array; count: number; score: number };
type Init = {
  player: { name: string; address: string | null };
  daily?: { day: number; seed: string; closesAt: number } | null;
  replay?: { seed: string; moves: string; count: number; player: string } | null;
};
const daily = (seed = SEED, day = DAY) => ({ day, seed, closesAt: CLOSES_AT });
const signedIn = (extra: Partial<Init> = {}): Init => ({ player: { name: "Ana", address: PLAYER }, daily: daily(), replay: null, ...extra });

/** Las jugadas de una partida entera, apretando siempre la primera dirección que mueve algo. */
function wholeGame(seed: string) {
  const game = create(seed);
  const moves: number[] = [];
  while (!game.over) {
    const direction = [3, 2, 1, 0].find((d) => move(game, d))!;
    moves.push(direction);
  }
  return { moves, score: game.score };
}

// Cada caso abre la página entera en jsdom y juega decenas de jugadas.
vi.setConfig({ testTimeout: 30_000 });

const opened: JSDOM[] = [];
afterEach(() => {
  vi.useRealTimers();
  for (const dom of opened.splice(0)) dom.window.close();
});

/**
 * Abre el juego como lo haría el hub. `init`: lo que contesta, o null si
 * todavía no contestó. `saved`: lo guardado en una visita anterior.
 */
function open({ init = signedIn(), embedded = true, saved = {}, lang = "es" }: { init?: Init | null; embedded?: boolean; saved?: Record<string, string>; lang?: string } = {}) {
  const problems: string[] = [];
  const virtualConsole = new VirtualConsole();
  virtualConsole.on("jsdomError", (error: Error) => {
    // jsdom no dibuja en canvas: el juego sigue sin la cinta.
    if (!/not implemented/i.test(error.message)) problems.push(error.message);
  });
  const html = read(BUILD, "index.html");
  const dom = new JSDOM(html, { runScripts: "outside-only", pretendToBeVisual: true, virtualConsole, url: `http://localhost/games/2048/index.html?lang=${lang}` });
  opened.push(dom);
  const { window } = dom;
  for (const [key, value] of Object.entries(saved)) window.localStorage.setItem(key, value);

  const sent = { runs: [] as RunMessage[], achievements: [] as string[], over: [] as number[], records: [] as number[], live: [] as number[] };
  let answer: (init: Init) => void = () => {};
  let confirm: (run: { day: number; count: number; score: number; simulated?: boolean }) => void = () => {};
  Object.assign(window, {
    // Sin animaciones, así todo pasa en el momento.
    matchMedia: () => ({ matches: true }),
    StellarHub: {
      embedded,
      onInit: (fn: (init: Init) => void) => {
        answer = fn;
        if (init) fn(init);
      },
      score: (n: number) => sent.live.push(n),
      gameOver: (n: number) => sent.over.push(n),
      submit: (n: number) => sent.records.push(n),
      achievement: (id: string) => sent.achievements.push(id),
      submitRun: (run: RunMessage) => sent.runs.push(run),
      onVerified: (fn: typeof confirm) => {
        confirm = fn;
      },
    },
  });
  for (const [, src] of html.matchAll(/<script src="(js\/[^"]+)"/g)) window.eval(read(BUILD, src));

  const $ = (selector: string) => window.document.querySelector<HTMLElement>(selector)!;
  const press = (key: string) => $("body").dispatchEvent(new window.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  const click = (label: string) => {
    const buttons = [...window.document.querySelectorAll("button")];
    const target = buttons.find((b) => b.textContent === label);
    if (!target) throw new Error(`no hay botón "${label}": ${buttons.map((b) => b.textContent).join(" | ")}`);
    target.click();
  };
  return {
    window,
    sent,
    problems,
    $,
    press,
    click,
    text: (selector: string) => $(selector).textContent!.trim(),
    play: (moves: number[]) => moves.forEach((d) => press(KEYS[d])),
    answer: (late: Init) => answer(late),
    confirm: (day: number, count: number, score: number, simulated = false) => confirm({ day, count, score, simulated }),
    mode: () => $("#app").dataset.mode,
    storage: () => Object.fromEntries(Object.entries({ ...window.localStorage }).map(([k, v]) => [k, String(v)])),
  };
}

describe("el build de 2048", () => {
  it("el motor es copia exacta del que usa el hub", () => {
    expect(read(BUILD, "js/engine-2048.js")).toBe(read(ROOT, "src/lib/replay/engine-2048.js"));
  });

  it("los archivos propios son los de la receta: nadie los editó en el build", () => {
    const own = (readdirSync(EXTRA, { recursive: true, encoding: "utf8" }) as string[]).filter((f) => /\.\w+$/.test(f));
    expect(own.length).toBeGreaterThan(8);
    for (const file of own) {
      if (file === "body.html") expect(read(BUILD, "index.html")).toContain(read(EXTRA, file));
      else expect(read(BUILD, file), file).toBe(read(EXTRA, file));
    }
  });

  it("carga todos sus scripts, y el clásico sigue con el código original", () => {
    const html = read(BUILD, "index.html");
    const scripts = [...html.matchAll(/<script src="(js\/[^"]+)"/g)].map((m) => m[1]);
    for (const src of scripts) expect(existsSync(path.join(BUILD, src)), src).toBe(true);
    expect(readdirSync(path.join(BUILD, "js")).map((f) => `js/${f}`).sort()).toEqual([...scripts].sort());
    const patch = read(BUILD, "hub-changes.patch");
    expect(patch).not.toMatch(/^--- a\/js\//m);
    expect(html).toContain("Gabriele Cirulli");
    expect(html).toContain('href="LICENSE.txt"');
  });

  it("los textos en español y en inglés tienen las mismas claves", () => {
    const { window } = open();
    const { ES, EN, pickLang } = (window as unknown as { SGHTexts: { ES: object; EN: object; pickLang: (s: string, p: string) => string } }).SGHTexts;
    expect(Object.keys(EN)).toEqual(Object.keys(ES));
    expect(pickLang("?lang=en", "es-AR")).toBe("en");
    expect(pickLang("?lang=xx", "es-AR")).toBe("es");
    expect(pickLang("", "pt-BR")).toBe("en");
  });

  it("los logros que manda son los de la ficha", () => {
    expect(ficha.achievements.map((a) => a.id)).toEqual(["tile-512", "tile-1024", "tile-2048", "tile-4096", "daily"]);
    expect(ficha.sdk && ficha.hostedSdk).toBe(true);
  });
});

describe("el desafío diario", () => {
  it("se abre solo con el tablero de la semilla y manda la partida una sola vez al terminar", () => {
    vi.useFakeTimers();
    const app = open();
    expect(app.mode()).toBe("daily");
    const { moves, score } = wholeGame(SEED);
    app.play(moves);
    app.play([0, 1, 2, 3]);
    vi.runOnlyPendingTimers();
    expect(app.sent.runs).toHaveLength(1);
    const [run] = app.sent.runs;
    expect(run).toMatchObject({ day: DAY, count: moves.length, score });
    // El hub y el contrato hacen esta misma cuenta.
    expect(replay(SEED, Uint8Array.from(run.moves), run.count)).toMatchObject({ score, over: true });
    expect(app.sent.achievements).toContain("daily");
    // No se mezcla con el récord del clásico.
    expect(app.sent.over).toEqual([]);
    expect(app.sent.records).toEqual([]);
    expect(app.problems).toEqual([]);
  });

  it("plantarse pregunta antes, cierra la partida y la manda una vez", () => {
    const app = open();
    app.click("Plantarme");
    expect(app.$("#sheet").hidden).toBe(true); // Sin jugadas no hay nada que mandar.
    const { moves } = wholeGame(SEED);
    app.play(moves.slice(0, 20));
    app.click("Plantarme");
    app.play(moves.slice(20, 24));
    app.press("Escape");
    expect(app.sent.runs).toHaveLength(0);
    app.play(moves.slice(20, 24));
    app.click("Plantarme");
    app.click("Sí, me planto");
    expect(app.sent.runs).toHaveLength(1);
    expect(app.sent.runs[0]).toMatchObject({ day: DAY, count: 24 });
    app.play(moves.slice(24, 30));
    expect(app.text("#moves")).toBe("24");
    expect(app.text("#sheet-stamp")).toBe("Para verificar");
  });

  it("no tiene deshacer, y R no la reinicia", () => {
    const app = open();
    app.play(wholeGame(SEED).moves.slice(0, 10));
    app.press("r");
    expect(app.text("#moves")).toBe("10");
  });

  it("al recargar se retoma si es el mismo día y la misma semilla", () => {
    const { moves } = wholeGame(SEED);
    const before = open();
    before.play(moves.slice(0, 30));
    const saved = before.storage();

    const same = open({ saved });
    expect(same.text("#moves")).toBe("30");
    same.play(moves.slice(30, 31));
    same.click("Plantarme");
    same.click("Sí, me planto");
    expect(same.sent.runs[0].count).toBe(31);

    expect(open({ saved, init: signedIn({ daily: daily(OTHER_SEED) }) }).text("#moves")).toBe("0");
    const tomorrow = open({ saved, init: signedIn({ daily: daily(SEED, DAY + 1) }) });
    expect(tomorrow.text("#moves")).toBe("0");
    expect(Object.keys(tomorrow.storage()).filter((k) => k.startsWith("daily:"))).toEqual([]);
  });

  it("un guardado tocado a mano se descarta", () => {
    const key = `daily:${SEED}`;
    const run = { seed: SEED, day: DAY };
    for (const bad of ["{", "null", "7", JSON.stringify({ day: DAY, run: { ...run, moves: "A".repeat(14), count: 40 } }), JSON.stringify({ day: DAY, run: { ...run, moves: "*", count: 1 } })]) {
      const app = open({ saved: { [key]: bad } });
      expect(app.text("#moves"), bad).toBe("0");
      expect(app.problems, bad).toEqual([]);
    }
  });

  it("terminada, el mismo tablero se juega de nuevo desde cero y la mejor marca del día queda", () => {
    const first = open();
    first.play(wholeGame(SEED).moves.slice(0, 30));
    first.click("Plantarme");
    first.click("Sí, me planto");
    const { score } = first.sent.runs[0];
    first.click("Jugarlo de nuevo");
    expect(first.text("#moves")).toBe("0");
    // También si el hub vuelve a abrir el juego: la partida ya la tiene él, así que no se manda otra vez.
    const second = open({ saved: first.storage() });
    expect(second.text("#moves")).toBe("0");
    expect(second.text("#best")).toBe(String(score));
    expect(second.sent.runs).toHaveLength(0);
  });

  it("a las 8.000 jugadas se termina, que es lo que acepta el contrato", () => {
    const app = open();
    const { Run } = (app.window as unknown as { SGHRun: { Run: new (seed: string, day: number) => { move: (d: number) => unknown; end: string | null; moves: number[] } } }).SGHRun;
    const engine = (app.window as unknown as { SGH2048: { MAX_MOVES: number } }).SGH2048;
    expect(engine.MAX_MOVES).toBe(8000);
    engine.MAX_MOVES = 5;
    const run = new Run(SEED, DAY);
    for (const d of wholeGame(SEED).moves.slice(0, 9)) run.move(d);
    expect(run.moves).toHaveLength(5);
    expect(run.end).toBe("limit");
  });

  it.skipIf(!existsSync(VECTORS))("la maratón de 8.000 jugadas de los vectores del contrato: avisa, corta en la última y la manda", () => {
    vi.useFakeTimers();
    const { legal } = JSON.parse(readFileSync(VECTORS, "utf8")) as { legal: { seed: string; count: number; moves: string; score: number }[] };
    const run = legal.find((r) => r.count === 8000)!;
    const all = decodeMoves(Uint8Array.from(Buffer.from(run.moves, "hex")), run.count);
    const almost = { seed: run.seed, day: DAY, moves: Buffer.from(encodeMoves(all.slice(0, 7995))).toString("base64url"), count: 7995 };
    const app = open({ init: signedIn({ daily: daily(run.seed) }), saved: { [`daily:${run.seed}`]: JSON.stringify({ day: DAY, best: 0, run: almost }) } });
    expect(app.text("#note")).toBe("Quedan 5 jugadas: el contrato acepta hasta 8.000.");
    app.play(all.slice(7995));
    app.play([0, 1, 2, 3]);
    vi.advanceTimersByTime(1000);
    expect(app.text("#sheet-title")).toBe("Llegaste a 8.000 jugadas");
    expect(app.sent.runs).toHaveLength(1);
    expect(app.sent.runs[0]).toMatchObject({ count: 8000, score: run.score });
  });
});

describe("la práctica", () => {
  it("sin tablero lo dice con claridad, según por qué falta", () => {
    const cases: [Parameters<typeof open>[0], RegExp][] = [
      [{ init: { player: { name: "Invitado", address: null }, daily: null } }, /práctica: no se verifica\. Tu tablero de hoy se juega con tu cuenta/],
      [{ init: signedIn({ daily: null }) }, /práctica: no se verifica\. Tu tablero de hoy se abre desde Desafío diario/],
      [{ init: null, embedded: false }, /práctica: no se verifica\. El tablero de hoy se juega desde/],
    ];
    for (const [options, note] of cases) {
      const app = open(options);
      expect(app.mode()).toBe("classic");
      app.click("Desafío diario");
      expect(app.text("#note")).toMatch(note);
    }
  });

  it("al terminar no manda nada ni cuenta como desafío", () => {
    vi.useFakeTimers();
    const { moves } = wholeGame(SEED);
    const almost = moves.slice(0, -1);
    const run = { seed: SEED, day: null, moves: Buffer.from(encodeMoves(almost)).toString("base64url"), count: almost.length };
    const app = open({ init: signedIn({ daily: null }), saved: { mode: '"daily"', practice: JSON.stringify({ run, best: 0 }) } });
    expect(app.text("#moves")).toBe(String(almost.length));
    app.play(moves.slice(-1));
    vi.advanceTimersByTime(1000);
    expect(app.text("#sheet-title")).toBe("Fin de la práctica");
    expect(app.text("#sheet-stamp")).toBe("Práctica");
    expect(app.sent.runs).toEqual([]);
    expect(app.sent.achievements).not.toContain("daily");
  });

  it("con un tablero del hub pero sin cuenta también es práctica, y el hub igual recibe la partida", () => {
    const app = open({ init: { player: { name: "Invitado", address: null }, daily: daily(), replay: null } });
    expect(app.mode()).toBe("daily");
    expect(app.text("#note")).toMatch(/práctica: no se verifica/);
    app.play(wholeGame(SEED).moves.slice(0, 8));
    app.click("Plantarme");
    app.click("Sí, me planto");
    expect(app.text("#sheet-stamp")).toBe("Práctica");
    expect(app.text("#sheet-body")).not.toMatch(/firm/i);
    expect(app.sent.runs).toHaveLength(1);
    expect(app.sent.achievements).toEqual([]);
  });

  it("si el tablero de hoy llega tarde, no corta la práctica sin preguntar", () => {
    vi.useFakeTimers();
    const app = open({ init: null });
    app.click("Desafío diario");
    expect(app.text("#sheet-title")).toBe("Buscando tu tablero de hoy");
    vi.advanceTimersByTime(5000);
    app.click("Practicar mientras tanto");
    app.play([0, 1, 2, 3, 0, 1, 2, 3]);
    app.answer(signedIn());
    expect(app.text("#sheet-title")).toBe("Tu tablero de hoy está listo");
    app.click("Jugar el de hoy");
    expect(app.text("#moves")).toBe("0");
    app.play(wholeGame(SEED).moves.slice(0, 3));
    expect(app.text("#moves")).toBe("3");
  });

  describe("cuando el hub contesta primero sin tablero y después con el de hoy", () => {
    const without = signedIn({ daily: null });

    it("sin nada empezado se abre directo", () => {
      const fromClassic = open({ init: without });
      expect(fromClassic.mode()).toBe("classic");
      fromClassic.answer(signedIn());
      expect(fromClassic.mode()).toBe("daily");
      expect(fromClassic.text("#note")).toMatch(/Este tablero es sólo tuyo/);

      const fromPractice = open({ init: without });
      fromPractice.click("Desafío diario");
      fromPractice.answer(signedIn());
      expect(fromPractice.text("#note")).toMatch(/Este tablero es sólo tuyo/);
      expect(fromPractice.$("#sheet").hidden).toBe(true);
    });

    it("una práctica empezada sigue igual si la persona quiere", () => {
      const app = open({ init: without });
      app.click("Desafío diario");
      app.play([0, 1, 2, 3, 0, 1]);
      const moves = app.text("#moves");
      app.answer(signedIn());
      expect(app.text("#sheet-title")).toBe("Tu tablero de hoy está listo");
      app.click("Seguir practicando");
      expect(app.text("#moves")).toBe(moves);
      app.play([2, 3, 0, 1]);
      expect(Number(app.text("#moves"))).toBeGreaterThan(Number(moves));
      expect(app.sent.runs).toEqual([]);
      // Y puede pasar al de hoy cuando quiera.
      expect(app.text("#note")).toMatch(/Tu tablero de hoy ya está listo/);
      app.click("Jugar el de hoy");
      expect(app.text("#moves")).toBe("0");
      expect(app.text("#note")).toMatch(/Este tablero es sólo tuyo/);
    });

    it("un clásico empezado tampoco se corta, y queda guardado si pasa al desafío", () => {
      const app = open({ init: without });
      app.play([0, 1, 2, 3, 0, 1, 2, 3]);
      const saved = app.storage().gameState;
      app.answer(signedIn());
      expect(app.mode()).toBe("classic");
      app.press("Escape");
      expect(app.$("#sheet").hidden).toBe(true);
      expect(app.storage().gameState).toBe(saved);

      const other = open({ init: without });
      other.play([0, 1, 2, 3, 0, 1, 2, 3]);
      const kept = other.storage().gameState;
      other.answer(signedIn());
      other.click("Jugar el de hoy");
      expect(other.mode()).toBe("daily");
      expect(other.storage().gameState).toBe(kept);
    });

    it("una repetición no se interrumpe: el tablero espera en su pestaña", () => {
      const { moves } = wholeGame(OTHER_SEED);
      const replayInit = { seed: OTHER_SEED, moves: Buffer.from(encodeMoves(moves)).toString("base64url"), count: moves.length, player: PLAYER };
      const app = open({ init: signedIn({ daily: null, replay: replayInit }) });
      app.answer(signedIn());
      expect(app.mode()).toBe("replay");
      expect(app.$("[data-mode=daily]").classList.contains("pending")).toBe(true);
    });
  });
});

describe("el clásico", () => {
  it("guarda el récord y la partida como siempre, y avisa al hub una vez al terminar", () => {
    vi.useFakeTimers();
    const app = open({ init: { player: { name: "Invitado", address: null }, daily: null } });
    for (let i = 0; i < 6000 && app.sent.over.length === 0; i++) app.press(KEYS[[3, 2, 3, 1, 2, 0][i % 6]]);
    app.play([0, 1, 2, 3]);
    vi.advanceTimersByTime(1000);
    expect(app.sent.over).toHaveLength(1);
    const score = app.sent.over[0];
    expect(score).toBeGreaterThan(0);
    expect(app.storage().bestScore).toBe(String(score));
    expect(app.text("#sheet-title")).toBe("No quedan movimientos");
    app.press("r");
    expect(app.text("#score")).toBe("0");
    expect(app.$("#sheet").hidden).toBe(true);
    expect(app.sent.runs).toEqual([]);
  });

  it("retoma la partida que ya estaba guardada con la versión anterior", () => {
    const cells = [[{ position: { x: 0, y: 0 }, value: 1024 }, { position: { x: 0, y: 1 }, value: 1024 }, null, null], [null, null, null, null], [null, null, null, null], [null, null, null, null]];
    const gameState = JSON.stringify({ grid: { size: 4, cells }, score: 20_000, over: false, won: false, keepPlaying: false });
    const app = open({ init: signedIn({ daily: null }), saved: { bestScore: "31000", gameState } });
    expect(app.mode()).toBe("classic");
    expect(app.text("#score")).toBe("20.000");
    expect(app.text("#best")).toBe("31.000");
    app.press("ArrowUp");
    expect(app.sent.achievements).toEqual(["tile-512", "tile-1024", "tile-2048"]);
    expect(app.sent.records).toEqual([22_048]);
  });
});

describe("la repetición", () => {
  const { moves, score } = wholeGame(OTHER_SEED);
  const packed = Buffer.from(encodeMoves(moves)).toString("base64url");
  const shown = { seed: OTHER_SEED, moves: packed, count: moves.length, player: PLAYER };

  it("muestra de quién es, avanza con la barra y termina en el puntaje verificado", () => {
    vi.useFakeTimers();
    const app = open({ init: signedIn({ replay: shown }) });
    expect(app.mode()).toBe("replay");
    expect(app.text("#note")).toBe("Partida de GAAAAA...AAAA");
    const seek = app.$("#player-seek") as HTMLInputElement;
    expect(seek.max).toBe(String(moves.length));
    seek.value = "10";
    seek.dispatchEvent(new app.window.Event("input"));
    expect(app.text("#moves")).toBe("10");
    seek.value = String(moves.length);
    seek.dispatchEvent(new app.window.Event("input"));
    vi.advanceTimersByTime(1000);
    expect(app.text("#sheet-title")).toBe("Fin de la repetición");
    expect(app.text("#sheet-score").replace(/\D/g, "")).toBe(String(score));
    // Mirar no suma puntaje, ni logros, ni manda la partida de otro.
    expect(app.sent).toEqual({ runs: [], achievements: [], over: [], records: [], live: [0] });
    app.click("Jugar mi tablero");
    expect(app.mode()).toBe("daily");
  });

  it("con menos movimiento pedido no arranca sola, y el botón la pone en marcha", async () => {
    const app = open({ init: signedIn({ replay: shown }) });
    const toggle = app.$("#player-toggle");
    expect(toggle.getAttribute("aria-label")).toBe("Reproducir");
    toggle.click();
    expect(toggle.getAttribute("aria-label")).toBe("Pausar");
    await vi.waitFor(() => expect(Number(app.text("#moves"))).toBeGreaterThan(1), { timeout: 3000 });
    toggle.click();
    expect(toggle.getAttribute("aria-label")).toBe("Reproducir");
  });

  it("una partida con jugadas ilegales no se reproduce, y lo dice", () => {
    for (const bad of [{ ...shown, count: moves.length + 1 }, { ...shown, moves: "%%" }, { ...shown, seed: SEED }]) {
      const app = open({ init: signedIn({ replay: bad }) });
      expect(app.text("#sheet-title")).toBe("Esta partida no se puede ver");
      expect(app.problems).toEqual([]);
    }
  });
});

describe("cuando el contrato confirma la partida", () => {
  it("el sello pasa a verificada, sólo para esa partida: el día, las jugadas y el puntaje", () => {
    const { moves, score } = wholeGame(SEED);
    const page = open();
    page.play(moves);
    vi.useRealTimers();
    return vi.waitFor(() => expect(page.text("#sheet-stamp")).toBe("Para verificar"), 3000).then(() => {
      page.confirm(DAY, moves.length, score + 4);
      page.confirm(DAY, moves.length - 1, score);
      page.confirm(DAY + 1, moves.length, score);
      expect(page.text("#sheet-stamp")).toBe("Para verificar");
      page.confirm(DAY, moves.length, score);
      expect(page.text("#sheet-stamp")).toBe("Verificada");
      expect(page.text("#sheet-lead")).toBe("El contrato dice lo mismo.");
      expect(page.problems).toEqual([]);
    });
  });

  it("en el modo simulado del hub no dice que la confirmó un contrato", () => {
    const { moves, score } = wholeGame(SEED);
    const page = open();
    page.play(moves);
    vi.useRealTimers();
    return vi.waitFor(() => expect(page.text("#sheet-stamp")).toBe("Para verificar"), 3000).then(() => {
      page.confirm(DAY, moves.length, score, true);
      expect(page.text("#sheet-stamp")).toBe("Simulada");
      expect(page.text("#sheet-lead")).toBe("Acá no hubo ningún contrato.");
    });
  });
});
