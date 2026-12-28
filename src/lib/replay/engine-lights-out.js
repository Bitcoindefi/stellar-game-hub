/**
 * The rules of Apagón: a building with 5 by 5 windows. Pressing one flips it
 * and its neighbours above, below, left and right. Turn everything off.
 *
 * The same rules are in a Stellar contract (contracts/examples/lights-out), so
 * they are kept apart from the drawing, use whole numbers only, and take all
 * their luck from the seed. If you change them here, change them there too:
 * contracts/vectors/lights-out.json holds the two versions together.
 *
 * No dependencies and no ES modules, so a <script> tag (`window.LightsOut`) and
 * an import of the hub load the same file.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.LightsOut = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var SIZE = 5;
  var CELLS = SIZE * SIZE;
  var ALL = (1 << CELLS) - 1;
  var MAX_MOVES = 100;
  /** What the shortest solution is worth. Every extra press takes one away. */
  var PERFECT = 100;
  /** Sets of cells that change nothing when all of them are pressed: every board has four solutions. */
  var QUIET = [0, 0b1010110101000001010110101, 0b1101100000110110000011011, 0b0111010101110111010101110];

  /** The windows that a press flips, one bit per cell. */
  function flips(cell) {
    var row = Math.floor(cell / SIZE);
    var column = cell % SIZE;
    var bits = 1 << cell;
    if (row > 0) bits |= 1 << (cell - SIZE);
    if (row < SIZE - 1) bits |= 1 << (cell + SIZE);
    if (column > 0) bits |= 1 << (cell - 1);
    if (column < SIZE - 1) bits |= 1 << (cell + 1);
    return bits;
  }

  /** The windows that are on after pressing these cells of a dark building. */
  function after(cells) {
    var lights = 0;
    for (var cell = 0; cell < CELLS; cell++) if ((cells >> cell) & 1) lights ^= flips(cell);
    return lights;
  }

  function countBits(bits) {
    var n = 0;
    for (; bits; bits &= bits - 1) n++;
    return n;
  }

  /** The shortest of the four solutions, as a set of cells. */
  function shortest(solution) {
    return QUIET.map(function (quiet) {
      return solution ^ quiet;
    }).reduce(function (best, other) {
      return countBits(other) < countBits(best) ? other : best;
    });
  }

  /** A game that starts with these cells pressed. A set that leaves the building dark becomes the one in the middle. */
  function start(cells) {
    var solution = after(cells & ALL) === 0 ? 1 << Math.floor(CELLS / 2) : cells & ALL;
    var best = shortest(solution);
    return { lights: after(solution), solution: best, par: countBits(best), moves: [] };
  }

  /** The game of a seed: 32 bytes as 64 hexadecimal characters. Only the first four bytes count. */
  function create(seedHex) {
    if (!/^[0-9a-f]{64}$/i.test(seedHex)) throw new Error("seed");
    return start(parseInt(seedHex.slice(0, 8), 16) & ALL);
  }

  /** Presses a window. False, and nothing changes, if the game is over or there is no such window. */
  function move(game, cell) {
    if (game.lights === 0 || game.moves.length >= MAX_MOVES) return false;
    if (!(cell >= 0 && cell < CELLS && Math.floor(cell) === cell)) return false;
    game.lights ^= flips(cell);
    game.moves.push(cell);
    return true;
  }

  /** What a finished game is worth. */
  function score(game) {
    return game.lights === 0 ? PERFECT + game.par - game.moves.length : 0;
  }

  /** Plays a run again from the start, like the contract does. Throws if it is not legal. */
  function replay(seedHex, bytes, count) {
    if (!(count >= 1 && count <= MAX_MOVES)) throw new Error("count");
    if (bytes.length !== count) throw new Error("length");
    var game = create(seedHex);
    for (var i = 0; i < count; i++) {
      if (bytes[i] >= CELLS) throw new Error("cell " + i);
      if (game.lights === 0) throw new Error("over " + i);
      move(game, bytes[i]);
    }
    if (game.lights !== 0) throw new Error("unsolved");
    return { score: score(game), count: count, over: true, badges: count === game.par ? 1 : 0, par: game.par };
  }

  return {
    SIZE: SIZE,
    CELLS: CELLS,
    MAX_MOVES: MAX_MOVES,
    PERFECT: PERFECT,
    flips: flips,
    countBits: countBits,
    start: start,
    create: create,
    move: move,
    score: score,
    replay: replay,
  };
});
