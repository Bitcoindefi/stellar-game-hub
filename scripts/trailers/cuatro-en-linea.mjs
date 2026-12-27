/** Cuatro en línea. El robot piensa siete jugadas adelante; la máquina del juego, cuatro. */

/** Dentro de la página: la mejor columna para el jugador 1, leída de la tabla accesible del juego. */
function bestColumn(depth) {
  const cells = [...document.querySelectorAll(".board-state-body tr")].map((row) => [...row.querySelectorAll("td")].map((td) => (/^Player 1/.test(td.textContent) ? 1 : /^Player 2/.test(td.textContent) ? 2 : 0)));
  const ORDER = [3, 2, 4, 1, 5, 0, 6];
  const lines = [];
  for (let r = 0; r < 6; r++) for (let c = 0; c < 7; c++) for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [-1, 1]]) if (r + 3 * dr >= 0 && r + 3 * dr < 6 && c + 3 * dc < 7) lines.push([0, 1, 2, 3].map((i) => [r + i * dr, c + i * dc]));
  const rate = () => {
    let total = 0;
    for (const line of lines) {
      let mine = 0;
      let theirs = 0;
      for (const [r, c] of line) if (cells[r][c] === 1) mine++; else if (cells[r][c] === 2) theirs++;
      if (mine === 4) return 10_000;
      if (theirs === 4) return -10_000;
      if (!theirs) total += mine ** 3;
      if (!mine) total -= theirs ** 3;
    }
    return total;
  };
  const search = (player, left, alpha, beta) => {
    const now = rate();
    if (left === 0 || Math.abs(now) === 10_000) return [now + Math.sign(now) * left, -1];
    let top = [player === 1 ? -Infinity : Infinity, -1];
    for (const c of ORDER) {
      let r = 5;
      while (r >= 0 && cells[r][c]) r--;
      if (r < 0) continue;
      cells[r][c] = player;
      const [value] = search(3 - player, left - 1, alpha, beta);
      cells[r][c] = 0;
      if (player === 1 ? value > top[0] : value < top[0]) top = [value, c];
      if (player === 1) alpha = Math.max(alpha, value);
      else beta = Math.min(beta, value);
      if (alpha >= beta) break;
    }
    return top[1] === -1 ? [0, -1] : top;
  };
  return search(1, depth, -Infinity, Infinity)[1];
}

const over = () => Boolean(document.querySelector("dialog.message-body[open]"));
const readyOrOver = () => [...document.querySelectorAll(".game-control")].some((b) => !b.disabled) || document.querySelector("dialog.message-body[open]");

/** Juega hasta `turns` fichas propias, o hasta que alguien gane. La primera va donde se le diga. */
async function play(k, turns, first) {
  for (let n = 0; n < turns; n++) {
    await k.until(readyOrOver);
    if (await k.eval(over)) return;
    const column = n === 0 && first ? first : (await k.eval(bestColumn, 7)) + 1;
    await k.sleep(200);
    await k.key(String(column));
    await k.sleep(100);
  }
}

const start = (k) => k.click(/^Start game$/);

export const plan = {
  viewport: { width: 1024, height: 576 },
  scale: 2,
  alt: {
    es: "Fichas rojas y azules caen en un tablero de siete columnas. Las rojas cierran cuatro en línea y ganan; empieza otra partida y vuelven a ganar.",
    en: "Red and blue discs drop into a seven-column board. Red closes four in a row and wins; another game starts and red wins again.",
  },
  close: { paper: "#d8343d", ink: "#ffffff", accent: "#ffffff" },
  shots: [
    {
      name: "win",
      seconds: 4,
      take: "end",
      ready: start,
      async play(k) {
        await play(k, 21, 4);
        await k.sleep(700);
      },
    },
    {
      name: "opening",
      seconds: 3,
      speed: 1.5,
      fresh: { seed: 7 },
      ready: start,
      play: (k) => play(k, 4, 3),
    },
    {
      name: "close",
      seconds: 3.4,
      crop: [0.24, 0.42, 0.52],
      speed: 1.2,
      play: (k) => play(k, 5),
    },
    {
      name: "again",
      seconds: 2.2,
      take: "end",
      async play(k) {
        await play(k, 21);
        await k.sleep(900);
      },
    },
  ],
};
