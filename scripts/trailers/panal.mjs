/** Panal (Hextris). El robot mira qué bloque cae primero y gira el hexágono para juntar colores. */

/** Dentro de la página: cuántos giros conviene dar ahora. Positivo es la flecha izquierda. */
function turnsFor(tidy) {
  const hex = window.MainHex;
  const falling = window.blocks.filter((b) => !b.settled && !b.removed).sort((a, b) => a.distFromHex - b.distFromHex);
  if (!falling.length || window.gameState !== 1) return 0;
  const near = falling.filter((b) => b.distFromHex < falling[0].distFromHex + 60).slice(0, 6);
  const columns = hex.blocks.map((side) => side.filter((b) => !b.deleted).map((b) => b.color));
  const group = (cols, side, row, seen) => {
    const key = `${side},${row}`;
    if (seen.has(key)) return seen.size;
    seen.add(key);
    for (const [ds, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const next = (side + ds + 6) % 6;
      if (cols[next][row + dr] === cols[side][row]) group(cols, next, row + dr, seen);
    }
    return seen.size;
  };
  let top = { score: -Infinity, turns: 0 };
  for (const turns of [0, 1, -1, 2, -2, 3]) {
    const cols = columns.map((c) => [...c]);
    let score = -Math.abs(turns) * 0.3;
    for (const block of near) {
      const side = (((6 - block.fallingLane + hex.position + turns) % 6) + 6) % 6;
      cols[side].push(block.color);
      const size = group(cols, side, cols[side].length - 1, new Set());
      score += (tidy ? 1 : -1) * (size >= 3 ? size * size * 4 : size * 3);
      score -= cols[side].length ** 2 * (tidy ? 0.5 : 0.9) + (cols[side].length > 6 ? 200 : 0);
    }
    if (score > top.score) top = { score, turns };
  }
  return top.turns;
}

/** Desprolijo, amontona colores sin juntarlos; prolijo, los borra en cadena. */
async function playFor(k, ms, tidy = true) {
  for (let t = 0; t < ms; t += 100) {
    const turns = await k.eval(turnsFor, tidy);
    if (turns) await k.key(turns > 0 ? "ArrowLeft" : "ArrowRight");
    await k.sleep(100);
  }
}

const heights = () => window.MainHex.blocks.map((side) => side.length);

/** Sigue desprolijo hasta que las torres estén altas. */
async function pileUp(k, total) {
  await k.hold();
  for (let t = 0; t < 120_000; t += 500) {
    await playFor(k, 500, false);
    const now = await k.eval(heights);
    if (now.reduce((a, b) => a + b, 0) >= total || Math.max(...now) >= 7) return;
  }
}

/** Con la flecha de abajo apretada todo cae cuatro veces más rápido. */
async function rush(k, ms) {
  await k.page.keyboard.down("ArrowDown");
  await playFor(k, ms);
  await k.page.keyboard.up("ArrowDown");
}

export const plan = {
  alt: {
    es: "Bloques de colores caen hacia un hexágono desde seis lados. El hexágono gira para juntar tres o más del mismo color, que se borran en cadena mientras el puntaje sube.",
    en: "Colored blocks fall toward a hexagon from six sides. The hexagon spins to match three or more of the same color, which clear in chains as the score climbs.",
  },
  close: { paper: "#2c3e50", ink: "#ecf0f1", accent: "#f1c40f" },
  scale: 2,
  async open(k) {
    await k.sleep(1500);
    await k.key("Enter");
    await k.hold();
    await playFor(k, 40_000);
    await pileUp(k, 27);
  },
  shots: [
    { name: "chain", seconds: 4.8, crop: [0.1, 0.1, 0.8], play: (k) => rush(k, 4800) },
    {
      name: "close",
      seconds: 3.4,
      crop: [0.22, 0.22, 0.56],
      ready: (k) => pileUp(k, 24),
      play: (k) => rush(k, 3400),
    },
    { name: "storm", seconds: 5, crop: [0.1, 0.1, 0.8], play: (k) => rush(k, 5000) },
  ],
};
