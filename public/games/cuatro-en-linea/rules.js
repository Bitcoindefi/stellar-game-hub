/**
 * Las reglas: un tablero de seis filas por siete columnas, guardado en un
 * array de 42 casilleros (0 vacío, 1 y 2 los jugadores). La fila 0 es la de
 * arriba. No sabe nada de la pantalla ni de la máquina.
 */
(function (root) {
  "use strict";

  const ROWS = 6;
  const COLUMNS = 7;

  /** Todas las líneas de cuatro casilleros que entran en el tablero: 69. */
  const LINES = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLUMNS; c++) {
      for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [-1, 1]]) {
        const endRow = r + 3 * dr;
        if (endRow < 0 || endRow >= ROWS || c + 3 * dc >= COLUMNS) continue;
        LINES.push([0, 1, 2, 3].map((i) => (r + i * dr) * COLUMNS + c + i * dc));
      }
    }
  }

  /** Las líneas que pasan por cada casillero, para no mirarlas todas después de cada ficha. */
  const THROUGH = Array.from({ length: ROWS * COLUMNS }, (_, cell) => LINES.filter((line) => line.includes(cell)));

  const create = () => new Array(ROWS * COLUMNS).fill(0);

  /** El casillero donde cae una ficha en esa columna, o -1 si está llena. */
  function landing(cells, column) {
    if (!Number.isInteger(column) || column < 0 || column >= COLUMNS) return -1;
    for (let cell = (ROWS - 1) * COLUMNS + column; cell >= 0; cell -= COLUMNS) if (cells[cell] === 0) return cell;
    return -1;
  }

  /** La línea ganadora que pasa por ese casillero, o null. */
  function lineAt(cells, cell) {
    const player = cells[cell];
    if (!player) return null;
    return THROUGH[cell].find((line) => line.every((i) => cells[i] === player)) ?? null;
  }

  const full = (cells) => cells.slice(0, COLUMNS).every((cell) => cell !== 0);

  /**
   * La partida que resulta de esas jugadas (columnas de 0 a 6), o null si
   * alguna no se podía hacer: así se lee lo guardado sin creerle.
   */
  function replay(moves, first = 1) {
    const cells = create();
    let turn = first;
    let line = null;
    let last = -1;
    for (const column of moves) {
      const cell = line ? -1 : landing(cells, column);
      if (cell === -1) return null;
      cells[cell] = turn;
      last = cell;
      line = lineAt(cells, cell);
      turn = 3 - turn;
    }
    return { cells, turn, last, line, winner: line ? cells[line[0]] : 0, over: line !== null || full(cells) };
  }

  root.C4Rules = { ROWS, COLUMNS, LINES, create, landing, lineAt, full, replay };
})(typeof window === "undefined" ? globalThis : window);
