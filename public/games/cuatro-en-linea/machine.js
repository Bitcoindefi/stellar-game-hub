/**
 * La máquina. Mira jugadas hacia adelante (minimax con poda alfa-beta) y le
 * pone nota a cada tablero como lo hace c4, de Kenrick (MIT): en cada línea de
 * cuatro suma 1 por ficha propia, resta 1 por ficha del otro, y eleva al cubo.
 *
 * Los niveles cambian cuánto mira y cuánto se distrae: la fácil a veces no ve
 * que estás por ganar, la normal piensa lo mismo que la original y la difícil
 * mira el doble.
 */
(function (root) {
  "use strict";

  const { ROWS, COLUMNS, LINES, landing, lineAt } = root.C4Rules;

  /** Del centro para afuera: las mejores jugadas suelen estar ahí, y la poda corta antes. */
  const ORDER = [3, 2, 4, 1, 5, 0, 6];
  const WIN = 1_000_000;

  /** Los números de las líneas que pasan por cada casillero. */
  const LINES_AT = Array.from({ length: ROWS * COLUMNS }, (_, cell) => LINES.flatMap((line, i) => (line.includes(cell) ? [i] : [])));

  const LEVELS = {
    easy: { depth: 2, slips: 0.3 },
    normal: { depth: 4, slips: 0 },
    hard: { depth: 8, slips: 0 },
  };

  const cube = (n) => n * n * n;

  /** Qué tan bueno es el tablero para `player`, sin mirar adelante. */
  function rate(cells, player) {
    let total = 0;
    for (const line of LINES) total += cube(line.reduce((sum, i) => sum + (cells[i] === 0 ? 0 : cells[i] === player ? 1 : -1), 0));
    return total;
  }

  /**
   * El tablero mientras la máquina piensa. Lleva la cuenta de cada línea y la
   * nota total al día, para no recorrer las 69 líneas en cada tablero que mira:
   * una ficha sólo cambia las que pasan por ella. Todo desde el jugador 1.
   */
  function thinking(cells) {
    const sums = LINES.map((line) => line.reduce((sum, i) => sum + (cells[i] === 0 ? 0 : cells[i] === 1 ? 1 : -1), 0));
    let total = sums.reduce((all, sum) => all + cube(sum), 0);

    function put(cell, sign) {
      let four = false;
      for (const line of LINES_AT[cell]) {
        const before = sums[line];
        const after = before + sign;
        sums[line] = after;
        total += cube(after) - cube(before);
        if (after === 4 || after === -4) four = true;
      }
      return four;
    }

    /** El valor para quien juega ahora. Ganar antes vale más que ganar después. */
    function search(player, left, alpha, beta) {
      if (left === 0) return player === 1 ? total : -total;
      let best = -Infinity;
      for (const column of ORDER) {
        const cell = landing(cells, column);
        if (cell === -1) continue;
        const value = play(cell, player, left, alpha, beta);
        if (value > best) best = value;
        if (best > alpha) alpha = best;
        if (alpha >= beta) break;
      }
      // Tablero lleno: empate.
      return best === -Infinity ? 0 : best;
    }

    /** Lo que vale para `player` poner ahí. Deja el tablero como estaba. */
    function play(cell, player, left, alpha, beta) {
      const sign = player === 1 ? 1 : -1;
      cells[cell] = player;
      const value = put(cell, sign) ? WIN + left : -search(3 - player, left - 1, -beta, -alpha);
      put(cell, -sign);
      cells[cell] = 0;
      return value;
    }

    return { play };
  }

  const options = (cells) => ORDER.filter((column) => landing(cells, column) !== -1);

  /** La columna donde ese jugador gana ya, o -1. */
  function winningColumn(cells, player) {
    for (const column of options(cells)) {
      const cell = landing(cells, column);
      cells[cell] = player;
      const wins = lineAt(cells, cell) !== null;
      cells[cell] = 0;
      if (wins) return column;
    }
    return -1;
  }

  /** La columna que elige la máquina. No cambia el tablero que recibe. */
  function choose(board, player, level, random = Math.random) {
    const cells = board.slice();
    const { depth, slips } = LEVELS[level] ?? LEVELS.normal;
    const open = options(cells);
    if (open.length === 0) return -1;
    if (slips > 0 && random() < slips) {
      // Distraída: juega cualquiera, pero si gana en una no la deja pasar.
      const wins = winningColumn(cells, player);
      return wins !== -1 ? wins : open[Math.floor(random() * open.length)];
    }
    const { play } = thinking(cells);
    let best = -Infinity;
    let columns = [];
    for (const column of open) {
      // La ventana deja pasar los empates, para elegir al azar entre las mejores.
      const value = play(landing(cells, column), player, depth, best - 1, Infinity);
      if (value > best) {
        best = value;
        columns = [column];
      } else if (value === best) columns.push(column);
    }
    return columns[Math.floor(random() * columns.length)];
  }

  root.C4Machine = { LEVELS, choose, rate, winningColumn, ROWS, COLUMNS };
})(typeof window === "undefined" ? globalThis : window);
