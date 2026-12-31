/** Cuatro en línea. El robot juega con la máquina difícil del propio juego, contra la normal. */

/** Dentro de la página: la mejor columna para la roja, leída del tablero guardado. */
function bestColumn() {
  const { first, moves } = JSON.parse(localStorage.getItem("c4:game"));
  return window.C4Machine.choose(window.C4Rules.replay(moves, first).cells, 1, "hard", () => 0);
}

const over = () => document.getElementById("again").classList.contains("invite");
const readyOrOver = () => document.querySelector('#columns [aria-disabled="false"]') !== null || document.getElementById("again").classList.contains("invite");

/** Juega hasta `turns` fichas propias, o hasta que alguien gane. La primera va donde se le diga. */
async function play(k, turns, first) {
  for (let n = 0; n < turns; n++) {
    await k.until(readyOrOver);
    if (await k.eval(over)) return;
    const column = n === 0 && first ? first : (await k.eval(bestColumn)) + 1;
    await k.sleep(200);
    await k.key(String(column));
    await k.sleep(100);
  }
}

const start = (k) => k.click(/^Normal$/);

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
