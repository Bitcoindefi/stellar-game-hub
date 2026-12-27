/**
 * 2048. Las partidas las juega un robot con el mismo motor del juego y quedan
 * guardadas como cualquier partida a medias: el juego las abre, las comprueba
 * jugada por jugada y sigue desde ahí.
 */

/** Dentro de la página: busca una semilla con la que el robot llega a 2048. */
function rehearse({ goal, from }) {
  const engine = window.SGH2048;
  const POINTS = [15, 14, 13, 12, 8, 9, 10, 11, 7, 6, 5, 4, 0, 1, 2, 3];
  const copy = (game) => ({ ...game, board: game.board.slice(), rng: game.rng.slice() });
  const cells = (board) => Array.from({ length: 16 }, (_, i) => board[(i % 4) * 4 + (3 - (i >> 2))]);
  function value(board) {
    const flat = cells(board);
    let total = 0;
    let empty = 0;
    for (let i = 0; i < 16; i++) {
      if (!flat[i]) empty++;
      total += 2 ** flat[i] * 2 ** (POINTS[i] / 3 - 5) * (flat[i] ? 1 : 0);
    }
    return total * 4 + empty * 40;
  }
  // Sin mirar la suerte: prueba cada ficha que podría aparecer.
  function best(game, depth) {
    let top = { score: -1, direction: -1 };
    for (let direction = 0; direction < 4; direction++) {
      const next = copy(game);
      const step = engine.move(next, direction);
      if (!step) continue;
      next.board[step.spawn.cell] = 0;
      const free = [...next.board.keys()].filter((i) => next.board[i] === 0);
      const sample = free.length > 5 ? free.filter((_, i) => i % Math.ceil(free.length / 5) === 0) : free;
      let sum = 0;
      for (const cell of sample) {
        next.board[cell] = 1;
        next.over = false;
        sum += depth > 1 ? Math.max(0, best(next, depth - 1).score) : value(next.board);
        next.board[cell] = 0;
      }
      const score = sum / sample.length;
      if (score > top.score) top = { score, direction };
    }
    return top;
  }
  for (let n = from; ; n++) {
    const seed = n.toString(16).padStart(8, "0").repeat(8);
    const game = engine.create(seed);
    const moves = [];
    while (!game.over && game.maxExponent < goal) {
      const { direction } = best(game, 2);
      engine.move(game, direction);
      moves.push(direction);
    }
    if (game.maxExponent < goal) continue;
    // Llegó: lo que sigue es jugar sin cuidado hasta que no quede lugar.
    const peak = moves.length;
    while (!game.over) {
      const direction = [0, 1, 2, 3].find((d) => engine.move(game, (d + moves.length) % 4));
      moves.push((direction + moves.length) % 4);
    }
    return { seed, moves, peak };
  }
}

const KEYS = ["ArrowUp", "ArrowRight", "ArrowDown", "ArrowLeft"];

/** Abre el desafío con la partida ya jugada hasta `count`. */
async function resume(k, count) {
  const { seed, moves } = k.game;
  await k.eval(
    ({ seed, moves, count }) => {
      const { toBase64url } = window.SGHRun;
      const bytes = window.SGH2048.encodeMoves(moves.slice(0, count));
      localStorage.setItem("practice", JSON.stringify({ day: null, best: 0, run: { seed, day: null, moves: toBase64url(bytes), count } }));
      localStorage.setItem("mode", JSON.stringify("daily"));
      localStorage.setItem("sound", "false");
    },
    { seed, moves, count },
  );
  await k.page.reload();
  await k.sleep(500);
}

async function playOn(k, from, count, beat) {
  for (const direction of k.game.moves.slice(from, from + count)) {
    await k.key(KEYS[direction]);
    await k.sleep(beat);
  }
}

let game = null;

export const plan = {
  alt: {
    es: "Un tablero de 2048 se llena de fichas hasta que dos de 1024 se funden en una de 2048. Cada jugada queda perforada en una cinta de papel, y con esa cinta la partida se vuelve a jugar sola.",
    en: "A 2048 board fills with tiles until two 1024s merge into a 2048. Every move is punched into a paper tape, and the tape plays the whole game back on its own.",
  },
  async open(k) {
    k.game = game ??= await k.eval(rehearse, { goal: 11, from: 1 });
  },
  close: { paper: "#ffc93c", ink: "#0d2426", accent: "#0d2426" },
  shots: [
    {
      name: "merge",
      seconds: 3.6,
      take: "end",
      async ready(k) {
        await resume(k, k.game.peak - 24);
      },
      async play(k) {
        await playOn(k, k.game.peak - 24, 24, 130);
        await k.sleep(800);
      },
    },
    {
      // De cerca: cada jugada, un agujero en la cinta.
      name: "tape",
      seconds: 2.8,
      scale: 2,
      crop: [0.5, 0.5, 0.5],
      async ready(k) {
        await resume(k, 41);
      },
      play: (k) => playOn(k, 41, 20, 125),
    },
    {
      name: "ticket",
      seconds: 2.6,
      async ready(k) {
        await resume(k, k.game.moves.length - 6);
      },
      play: (k) => playOn(k, k.game.moves.length - 6, 6, 150),
    },
    {
      name: "replay",
      seconds: 5,
      speed: 2,
      async ready(k) {
        await k.click(/^Watch the replay$/);
        await k.click(/^4×$/);
        await k.eval((at) => {
          const bar = document.getElementById("player-seek");
          bar.value = String(at);
          bar.dispatchEvent(new Event("input", { bubbles: true }));
        }, k.game.peak - 560);
      },
      play: (k) => k.sleep(10_000),
    },
  ],
};
