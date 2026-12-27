/**
 * Motor de 2048 del Desafío diario. Es la misma partida en tres lugares: el
 * juego la juega, el hub la vuelve a jugar antes de mandarla y el contrato
 * `rules-2048` la vuelve a jugar en Stellar. Las reglas están escritas en
 * docs/verified-runs.md: si cambian acá, cambian también en el contrato
 * y en sus vectores de prueba.
 *
 * Sin dependencias y sin módulos ES, para que lo cargue igual una etiqueta
 * <script> del juego (`window.SGH2048`) que un import del hub.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.SGH2048 = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var SIZE = 4;
  var CELLS = SIZE * SIZE;
  var MAX_MOVES = 8000;
  /** Exponente de la ficha que da cada logro, en el orden de los bits. */
  var BADGE_EXPONENTS = [9, 10, 11, 12, 13]; // 512, 1024, 2048, 4096, 8192

  function rotl(x, k) {
    return ((x << k) | (x >>> (32 - k))) >>> 0;
  }

  /** Los 32 bytes de la semilla como texto hexadecimal, a 4 palabras de 32 bits (las primeras 16, big endian). */
  function seedState(seedHex) {
    if (!/^[0-9a-f]{64}$/i.test(seedHex)) throw new Error("seed");
    var s = [];
    for (var i = 0; i < 4; i++) s.push(parseInt(seedHex.slice(i * 8, i * 8 + 8), 16) >>> 0);
    if ((s[0] | s[1] | s[2] | s[3]) === 0) s[0] = 1;
    return s;
  }

  /** xoshiro128**: el siguiente entero de 32 bits sin signo. */
  function next(s) {
    var result = Math.imul(rotl(Math.imul(s[1], 5) >>> 0, 7), 9) >>> 0;
    var t = (s[1] << 9) >>> 0;
    s[2] = (s[2] ^ s[0]) >>> 0;
    s[3] = (s[3] ^ s[1]) >>> 0;
    s[1] = (s[1] ^ s[2]) >>> 0;
    s[0] = (s[0] ^ s[3]) >>> 0;
    s[2] = (s[2] ^ t) >>> 0;
    s[3] = rotl(s[3], 11);
    return result;
  }

  /** Suma una ficha: primero se sortea el valor y después la celda, siempre dos sorteos. */
  function spawn(game) {
    var exponent = next(game.rng) % 10 === 0 ? 2 : 1;
    var free = [];
    for (var i = 0; i < CELLS; i++) if (game.board[i] === 0) free.push(i);
    var cell = free[next(game.rng) % free.length];
    game.board[cell] = exponent;
    if (exponent > game.maxExponent) game.maxExponent = exponent;
    return { cell: cell, exponent: exponent };
  }

  /**
   * Las cuatro celdas de una línea, desde el borde hacia el que se empuja.
   * Una celda es `x * 4 + y`: x es la columna desde la izquierda, y la fila
   * desde arriba. 0 arriba, 1 derecha, 2 abajo, 3 izquierda.
   */
  function lineCell(direction, line, step) {
    if (direction === 0) return line * SIZE + step;
    if (direction === 1) return (SIZE - 1 - step) * SIZE + line;
    if (direction === 2) return line * SIZE + (SIZE - 1 - step);
    return step * SIZE + line;
  }

  function create(seedHex) {
    var game = { board: new Uint8Array(CELLS), rng: seedState(seedHex), score: 0, count: 0, maxExponent: 0, over: false };
    game.start = [spawn(game), spawn(game)];
    return game;
  }

  function isOver(board) {
    for (var i = 0; i < CELLS; i++) {
      if (board[i] === 0) return false;
      if (i % SIZE < SIZE - 1 && board[i] === board[i + 1]) return false;
      if (i < CELLS - SIZE && board[i] === board[i + SIZE]) return false;
    }
    return true;
  }

  /**
   * Una jugada. Devuelve null si no mueve nada (y entonces no cuenta ni se
   * registra); si no, qué se deslizó, qué se fusionó y qué ficha apareció,
   * para que el juego lo anime.
   */
  function move(game, direction) {
    if (game.over || direction < 0 || direction > 3) return null;
    var slides = [];
    var merges = [];
    var moved = false;
    for (var line = 0; line < SIZE; line++) {
      var target = 0;
      var last = 0; // exponente que todavía se puede fusionar en target - 1
      for (var step = 0; step < SIZE; step++) {
        var from = lineCell(direction, line, step);
        var exponent = game.board[from];
        if (exponent === 0) continue;
        game.board[from] = 0;
        var to;
        if (exponent === last) {
          to = lineCell(direction, line, target - 1);
          game.board[to] = exponent + 1;
          game.score += Math.pow(2, exponent + 1);
          if (exponent + 1 > game.maxExponent) game.maxExponent = exponent + 1;
          merges.push({ cell: to, exponent: exponent + 1 });
          last = 0;
        } else {
          to = lineCell(direction, line, target);
          game.board[to] = exponent;
          last = exponent;
          target++;
        }
        if (to !== from) moved = true;
        slides.push({ from: from, to: to, exponent: exponent });
      }
    }
    if (!moved) return null;
    game.count++;
    var added = spawn(game);
    game.over = isOver(game.board);
    return { slides: slides, merges: merges, spawn: added };
  }

  /** Jugadas de 2 bits: la jugada i va en el byte i >> 2, corrida (i & 3) * 2 bits. */
  function encodeMoves(moves) {
    var bytes = new Uint8Array(Math.ceil(moves.length / 4));
    for (var i = 0; i < moves.length; i++) bytes[i >> 2] |= (moves[i] & 3) << ((i & 3) * 2);
    return bytes;
  }

  function decodeMoves(bytes, count) {
    if (!Number.isInteger(count) || count < 0 || count > MAX_MOVES) throw new Error("count");
    if (bytes.length !== Math.ceil(count / 4)) throw new Error("length");
    if (count % 4 !== 0 && bytes[bytes.length - 1] >> ((count % 4) * 2) !== 0) throw new Error("padding");
    var moves = [];
    for (var i = 0; i < count; i++) moves.push((bytes[i >> 2] >> ((i & 3) * 2)) & 3);
    return moves;
  }

  function badges(maxExponent) {
    var mask = 0;
    for (var i = 0; i < BADGE_EXPONENTS.length; i++) if (maxExponent >= BADGE_EXPONENTS[i]) mask |= 1 << i;
    return mask;
  }

  /** Vuelve a jugar una partida entera. Tira un error si alguna jugada no es legal. */
  function replay(seedHex, bytes, count) {
    var moves = decodeMoves(bytes, count);
    if (count === 0) throw new Error("empty");
    var game = create(seedHex);
    for (var i = 0; i < moves.length; i++) if (!move(game, moves[i])) throw new Error("move " + i);
    return { score: game.score, count: count, maxTile: Math.pow(2, game.maxExponent), over: game.over, badges: badges(game.maxExponent), board: game.board };
  }

  return { SIZE: SIZE, MAX_MOVES: MAX_MOVES, BADGE_EXPONENTS: BADGE_EXPONENTS, create: create, move: move, replay: replay, badges: badges, encodeMoves: encodeMoves, decodeMoves: decodeMoves };
});
