/**
 * Los rompecabezas de Simon Tatham. Cada plano abre uno con una semilla fija,
 * le pide la solución al propio juego, lo vuelve a abrir sin resolver y lo
 * juega a mano, jugada por jugada.
 */

/** Dentro de la página: la partida como la guarda el juego. */
function saveFile() {
  const { Module, UTF8ToString } = window;
  const pointer = Module.cwrap("get_save_file", "number", [])();
  return UTF8ToString(pointer);
}
function asText() {
  const { Module, UTF8ToString } = window;
  return UTF8ToString(Module.cwrap("get_text_format", "number", [])()).trim().split("\n");
}

/** Abre `name#params#semilla`. */
async function puzzle(k, name, id) {
  const base = new URL(k.page.url()).origin;
  await k.page.goto(`${base}/games/rompecabezas/js/${name}.html?v=${Math.random()}#${id}`);
  await k.until(() => window.Module?.calledRun && document.getElementById("puzzlecanvas").width > 0);
  await k.sleep(400);
  // El tablero, a buen tamaño: es la manija que tiene el juego para agrandarlo.
  const box = await k.page.locator("#puzzlecanvas").boundingBox();
  const grow = 470 / box.height;
  const handle = await k.page.locator("#resizehandle").boundingBox();
  await k.page.mouse.move(handle.x + 3, handle.y + 3);
  await k.page.mouse.down();
  await k.page.mouse.move(handle.x + 3 + (box.width * (grow - 1)) / 2, handle.y + 3 + box.height * (grow - 1), { steps: 4 });
  await k.page.mouse.up();
  await k.sleep(300);
  await k.eval(() => {
    const canvas = document.getElementById("puzzlecanvas");
    window.scrollTo(0, canvas.getBoundingClientRect().top + window.scrollY - (window.innerHeight - canvas.getBoundingClientRect().height) / 2);
  });
  k.board = await k.page.locator("#puzzlecanvas").boundingBox();
}

/** La solución que da el botón "Solve", como texto. */
async function solution(k, name, id) {
  await puzzle(k, name, id);
  await k.click(/^Solve/);
  await k.sleep(300);
  return (await k.eval(saveFile)).split("\n").at(-2);
}

/** El centro de una casilla en la pantalla. `size` es el tablero en casillas, contando los bordes. */
const cell = (k, x, y, size, border = 0.5) => [(k.board.x + ((x + border + 0.5) / size) * k.board.width) / 1280, (k.board.y + ((y + border + 0.5) / size) * k.board.height) / 720];

export const plan = {
  scale: 2,
  alt: {
    es: "Cinco rompecabezas, uno detrás de otro: colores que inundan un tablero, un nudo de líneas que se desenreda, una red que se conecta, un campo minado que se abre y un cuarto que se ilumina.",
    en: "Five puzzles in a row: colors flood a board, a knot of lines comes untangled, a network connects, a minefield opens up and a room lights up.",
  },
  close: { title: "Simon Tatham's Puzzles", paper: "#f4f1ea", ink: "#1f2937", accent: "#1f2937" },
  shots: [
    {
      name: "flood",
      seconds: 3.2,
      crop: [0.14, 0.14, 0.72],
      async ready(k) {
        const id = "12x12c6m5#marea";
        const line = await solution(k, "flood", id);
        k.colors = line.slice(line.lastIndexOf("S") + 1).split(",").map(Number);
        await puzzle(k, "flood", id);
      },
      async play(k) {
        for (const color of k.colors) {
          const rows = await k.eval(asText);
          const y = rows.findIndex((row) => row.includes(String(color)));
          if (y < 0) break;
          await k.clickAt(...cell(k, rows[y].indexOf(String(color)), y, 13));
          await k.sleep(130);
        }
      },
    },
    {
      name: "untangle",
      seconds: 3.6,
      speed: 1.6,
      crop: [0.14, 0.14, 0.72],
      async ready(k) {
        const id = "14#nudo";
        const n = 14;
        const wide = Math.floor(Math.sqrt(n * 3));
        const points = [...(await solution(k, "untangle", id)).matchAll(/P(\d+):(-?\d+),(-?\d+)\/(\d+)/g)].map(([, p, x, y, d]) => ({ p: Number(p), x: x / d / wide, y: y / d / wide }));
        await puzzle(k, "untangle", id);
        const at = (fx, fy) => [(k.board.x + fx * k.board.width) / 1280, (k.board.y + fy * k.board.height) / 720];
        k.moves = points.map(({ p, x, y }) => ({ from: at(0.5 + (3 / 7) * Math.sin((p * 2 * Math.PI) / n), 0.5 - (3 / 7) * Math.cos((p * 2 * Math.PI) / n)), to: at(x, y) }));
      },
      async play(k) {
        for (const { from, to } of k.moves) {
          await k.moveTo(...from, 100);
          await k.page.mouse.down();
          await k.moveTo(...to, 230);
          await k.page.mouse.up();
        }
      },
    },
    {
      name: "net",
      seconds: 3,
      speed: 1.5,
      crop: [0.14, 0.14, 0.72],
      async ready(k) {
        const id = "7x7#red";
        const line = await solution(k, "net", id);
        k.turns = [...line.matchAll(/([ACF])(\d+),(\d+)/g)].map(([, how, x, y]) => ({ how, x: Number(x), y: Number(y) }));
        await puzzle(k, "net", id);
      },
      async play(k) {
        const order = k.turns.sort((a, b) => Math.hypot(a.x - 3, a.y - 3) - Math.hypot(b.x - 3, b.y - 3));
        for (const { how, x, y } of order) {
          const at = cell(k, x, y, 7.25, 0.124);
          await k.clickAt(...at, { button: how === "C" ? "right" : "left" });
          await k.sleep(60);
          if (how === "F") {
            await k.clickAt(...at);
            await k.sleep(60);
          }
        }
        await k.sleep(400);
      },
    },
    {
      name: "mines",
      seconds: 2.8,
      crop: [0.14, 0.14, 0.72],
      async ready(k) {
        const id = "14x14n30#campo";
        const at = (x, y) => cell(k, x, y, 17, 1.5);
        await puzzle(k, "mines", id);
        await k.clickAt(...at(6, 6));
        await k.sleep(400);
        await k.click(/^Solve/);
        await k.sleep(300);
        const solved = await k.eval(asText);
        await puzzle(k, "mines", id);
        k.solved = solved;
        k.at = at;
      },
      async play(k) {
        await k.clickAt(...k.at(6, 6));
        await k.sleep(250);
        // Las casillas libres más cerca de lo ya abierto, una por una.
        for (let n = 0; n < 40; n++) {
          const now = await k.eval(asText);
          let best = null;
          for (let y = 0; y < 14; y++)
            for (let x = 0; x < 14; x++) {
              if (now[y][x] !== "?" || k.solved[y][x] === "*") continue;
              const far = Math.hypot(x - 6, y - 6);
              if (!best || far < best.far) best = { x, y, far };
            }
          if (!best) break;
          await k.clickAt(...k.at(best.x, best.y));
          await k.sleep(66);
        }
      },
    },
    {
      name: "lightup",
      seconds: 2.8,
      crop: [0.14, 0.14, 0.72],
      async ready(k) {
        const id = "9x9b20s4d1#luz";
        const line = await solution(k, "lightup", id);
        k.lamps = [...line.matchAll(/L(\d+),(\d+)/g)].map(([, x, y]) => [Number(x), Number(y)]);
        await puzzle(k, "lightup", id);
      },
      async play(k) {
        for (const [x, y] of k.lamps) {
          await k.clickAt(...cell(k, x, y, 10));
          await k.sleep(130);
        }
      },
    },
  ],
};
