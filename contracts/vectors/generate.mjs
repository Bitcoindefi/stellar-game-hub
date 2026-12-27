// Writes contracts/vectors/2048.json from the JavaScript engine. The same file
// is checked by the engine (tests/replay-vectors.test.ts) and by the compiled
// contract (contracts/end-to-end/tests/vectors.rs), which is what holds the two
// versions of the rules together.
//
//   node contracts/vectors/generate.mjs
//
// The output is always the same for the same engine. It takes about a minute.
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import engine from "../../src/lib/replay/engine-2048.js";

const { MAX_MOVES, create, move, replay, encodeMoves } = engine;

const seedOf = (name) => createHash("sha256").update(`rules-2048 ${name}`).digest("hex");
const hex = (bytes) => Buffer.from(bytes).toString("hex");
const copyOf = (game) => ({ ...game, board: game.board.slice(), rng: game.rng.slice() });

/** The first legal move, trying the directions in the given order. */
function firstLegal(game, order) {
  for (const direction of order) if (move(copyOf(game), direction)) return direction;
  throw new Error("the game is over");
}

/** A player without a plan. Its choices come from a hash, so they never change. */
function randomPlayer(name) {
  let turn = 0;
  return (game) => {
    const start = createHash("sha256").update(`${name} ${turn++}`).digest()[0] % 4;
    return firstLegal(game, [0, 1, 2, 3].map((i) => (start + i) % 4));
  };
}

/** Pushes to the bottom left corner whenever it can. */
const cornerPlayer = () => (game) => firstLegal(game, [3, 2, 0, 1]);

/** The bigger the tile, the closer it should be to the corner, along a snake. */
const SNAKE = [0, 1, 2, 3, 7, 6, 5, 4, 8, 9, 10, 11, 15, 14, 13, 12];

function worth(game) {
  let total = 0;
  let free = 0;
  let weight = 1;
  for (const cell of SNAKE) {
    const exponent = game.board[cell];
    if (exponent === 0) free++;
    else total += 2 ** exponent * weight;
    weight *= 0.5;
  }
  return total + free * 32;
}

/**
 * Looks a few moves ahead. It knows the seed, so it knows which tiles are
 * coming: that is what it takes to play thousands of moves, and also the reason
 * why a verified run says nothing about who played it.
 */
function lookaheadPlayer() {
  const best = (game, left) => {
    if (left === 0) return worth(game);
    let value = -1;
    for (let direction = 0; direction < 4; direction++) {
      const next = copyOf(game);
      if (move(next, direction)) value = Math.max(value, best(next, left - 1));
    }
    return value;
  };
  return (game) => {
    // A full board is where games are lost, and also where few moves are legal.
    const free = game.board.filter((exponent) => exponent === 0).length;
    const depth = free > 5 ? 4 : free > 2 ? 6 : 8;
    let chosen = -1;
    let value = -Infinity;
    for (let direction = 0; direction < 4; direction++) {
      const next = copyOf(game);
      if (!move(next, direction)) continue;
      const found = best(next, depth - 1);
      if (found > value) {
        value = found;
        chosen = direction;
      }
    }
    return chosen;
  };
}

/** Plays until the end, or until `limit` moves. */
function play(seed, player, limit = MAX_MOVES) {
  const game = create(seed);
  const moves = [];
  while (!game.over && moves.length < limit) {
    const direction = player(game);
    if (!move(game, direction)) throw new Error("the player chose an illegal move");
    moves.push(direction);
  }
  return moves;
}

const legal = [];
function addLegal(name, seed, moves) {
  const bytes = encodeMoves(moves);
  const result = replay(seed, bytes, moves.length);
  legal.push({
    name,
    seed,
    count: moves.length,
    moves: hex(bytes),
    score: result.score,
    maxTile: result.maxTile,
    badges: result.badges,
    over: result.over,
  });
  return moves;
}

// The seed: all zero in the half that counts, and only there.
const ZERO_SEED = "0".repeat(64);
const ZERO_HALF_SEED = "0".repeat(32) + "f".repeat(32);
addLegal("seed of zeros", ZERO_SEED, play(ZERO_SEED, cornerPlayer()));
addLegal("the second half of the seed does not count", ZERO_HALF_SEED, play(ZERO_HALF_SEED, cornerPlayer()));
addLegal("seed of ones", "f".repeat(64), play("f".repeat(64), cornerPlayer()));

// Every length of the last byte, stopping before the end.
for (const count of [1, 2, 3, 4, 5]) {
  const seed = seedOf(`short ${count}`);
  addLegal(`${count} moves`, seed, play(seed, randomPlayer(`short ${count}`), count));
}

// Whole games.
for (let i = 1; i <= 12; i++) {
  const seed = seedOf(`random ${i}`);
  addLegal(`random game ${i}`, seed, play(seed, randomPlayer(`random ${i}`)));
}
for (let i = 1; i <= 6; i++) {
  const seed = seedOf(`corner ${i}`);
  addLegal(`corner game ${i}`, seed, play(seed, cornerPlayer()));
}

// Long games. The marathon is as long as a run can be, and reaches every badge.
const marathonSeed = seedOf("marathon");
const marathon = play(marathonSeed, lookaheadPlayer());
if (marathon.length !== MAX_MOVES) throw new Error(`the marathon stopped after ${marathon.length} moves`);
for (const count of [200, 1000, 2500, 5000, MAX_MOVES]) {
  addLegal(`marathon, ${count} moves`, marathonSeed, marathon.slice(0, count));
}

const illegal = [];
/** `error` is a name in the `Error` enum of rules-2048, and `js` what the engine says. */
function addIllegal(name, error, js, seed, bytes, count) {
  try {
    replay(seed, bytes, count);
  } catch (thrown) {
    if (thrown.message !== js) throw new Error(`${name}: expected "${js}" and got "${thrown.message}"`);
    illegal.push({ name, seed, count, moves: hex(bytes), error, js });
    return;
  }
  throw new Error(`${name}: the engine accepted it`);
}

const seed = seedOf("illegal");
const whole = play(seed, randomPlayer("illegal"));
const whole4 = whole.slice(0, 40);
const whole5 = whole.slice(0, 41);
const packed4 = encodeMoves(whole4);
const packed5 = encodeMoves(whole5);

addIllegal("no moves", "NoMoves", "empty", seed, new Uint8Array(0), 0);
addIllegal("bytes without a count", "WrongLength", "length", seed, packed4, 0);
addIllegal("a count without bytes", "WrongLength", "length", seed, new Uint8Array(0), 40);
addIllegal("one byte missing", "WrongLength", "length", seed, packed4.slice(0, -1), 40);
addIllegal("one zero byte too many", "WrongLength", "length", seed, Uint8Array.of(...packed4, 0), 40);
addIllegal("a count one byte longer than the moves", "WrongLength", "length", seed, packed4, 41);
for (const bit of [2, 5, 7]) {
  const dirty = packed5.slice();
  dirty[dirty.length - 1] |= 1 << bit;
  addIllegal(`garbage in unused bit ${bit}`, "DirtyPadding", "padding", seed, dirty, 41);
}
addIllegal("more moves than allowed", "TooManyMoves", "count", marathonSeed, encodeMoves([...marathon, 0]), MAX_MOVES + 1);
addIllegal("a count of 4,294,967,295", "TooManyMoves", "count", seed, packed4, 0xffffffff);

/** The first direction that does nothing after playing `moves`, or -1. */
function deadMove(from, moves) {
  const game = create(from);
  for (const direction of moves) move(game, direction);
  return [0, 1, 2, 3].findIndex((direction) => !move(copyOf(game), direction));
}
const deadAt = (from, moves, start) => {
  for (let i = start; i < moves.length; i++) {
    const direction = deadMove(from, moves.slice(0, i));
    if (direction >= 0) return [...moves.slice(0, i), direction];
  }
  throw new Error("every move changed the board");
};
const early = deadAt(seed, whole, 1);
addIllegal("a move that does nothing, last", "IllegalMove", `move ${early.length - 1}`, seed, encodeMoves(early), early.length);
const middle = [...early, ...whole.slice(early.length - 1)];
addIllegal("a move that does nothing, and more after it", "IllegalMove", `move ${early.length - 1}`, seed, encodeMoves(middle), middle.length);
const late = deadAt(marathonSeed, marathon, 4000);
addIllegal("a move that does nothing after thousands", "IllegalMove", `move ${late.length - 1}`, marathonSeed, encodeMoves(late), late.length);
for (const direction of [0, 1, 2, 3]) {
  addIllegal(`move ${direction} after the end`, "MoveAfterEnd", `move ${whole.length}`, seed, encodeMoves([...whole, direction]), whole.length + 1);
}

// The same moves on the board of somebody else.
const copied = seedOf("somebody else");
const breaksAt = (() => {
  const game = create(copied);
  return whole.findIndex((direction) => !move(game, direction));
})();
addIllegal("the run of another player", "IllegalMove", `move ${breaksAt}`, copied, encodeMoves(whole), whole.length);

const line = (vector) => `    ${JSON.stringify(vector)}`;
const output = `{
  "source": "node contracts/vectors/generate.mjs",
  "maxMoves": ${MAX_MOVES},
  "legal": [
${legal.map(line).join(",\n")}
  ],
  "illegal": [
${illegal.map(line).join(",\n")}
  ]
}
`;
writeFileSync(new URL("2048.json", import.meta.url), output);
for (const { name, count, score, maxTile, over } of legal) console.log(`${name}: ${count} moves, ${score} points, ${maxTile}${over ? ", over" : ""}`);
console.log(`${legal.length} legal runs and ${illegal.length} illegal ones`);
