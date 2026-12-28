// Writes contracts/vectors/lights-out.json from the JavaScript rules. The same
// file is checked by those rules (tests/lights-out.test.ts) and by the compiled
// contract (contracts/end-to-end/tests/vectors.rs).
//
//   node contracts/vectors/generate-lights-out.mjs
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import engine from "../../src/lib/replay/engine-lights-out.js";

const { CELLS, MAX_MOVES, create, replay } = engine;

const seedOf = (name) => createHash("sha256").update(`lights-out ${name}`).digest("hex");
const hex = (bytes) => Buffer.from(bytes).toString("hex");
const cellsOf = (bits) => Array.from({ length: CELLS }, (_, cell) => cell).filter((cell) => (bits >> cell) & 1);

const legal = [];
function addLegal(name, seed, moves) {
  const { score, badges, over } = replay(seed, Uint8Array.from(moves), moves.length);
  legal.push({ name, seed, count: moves.length, moves: hex(moves), score, badges, over });
}

const illegal = [];
/** `error` is a name in the `Error` enum of the contract, and `js` what the rules in JavaScript say. */
function addIllegal(name, error, js, seed, moves, count = moves.length) {
  let said = "nothing";
  try {
    replay(seed, Uint8Array.from(moves), count);
  } catch (thrown) {
    said = thrown.message;
  }
  if (said !== js) throw new Error(`${name}: expected "${js}" and got "${said}"`);
  illegal.push({ name, seed, count, moves: hex(moves), error, js });
}

for (let i = 1; i <= 20; i++) {
  const seed = seedOf(`shortest ${i}`);
  addLegal(`shortest solution ${i}`, seed, cellsOf(create(seed).solution));
}

const seed = seedOf("one");
const best = cellsOf(create(seed).solution);
addLegal("backwards", seed, [...best].reverse());
addLegal("one window pressed twice", seed, [0, 0, ...best]);
// Longer than needed: pairs of presses that undo each other, up to the limit.
const padded = [...best];
while (padded.length + 2 <= MAX_MOVES) padded.unshift(12, 12);
addLegal("as long as it can be", seed, padded);

// Seeds that leave the building dark, so the middle window takes their place.
const quiet = { zeros: 0, first: 0b1010110101000001010110101, second: 0b1101100000110110000011011, both: 0b0111010101110111010101110 };
for (const [name, bits] of Object.entries(quiet)) addLegal(`a dark board, ${name}`, bits.toString(16).padStart(8, "0") + "0".repeat(56), [12]);
// Only the low 25 bits of the first four bytes count.
addLegal("the top bits of the seed do not count", "fe000001" + "f".repeat(56), [0]);

addIllegal("no moves", "WrongCount", "count", seed, []);
addIllegal("more moves than allowed", "WrongCount", "count", seed, [...padded, 12, 12].slice(0, MAX_MOVES + 1));
addIllegal("bytes without a count", "WrongCount", "count", seed, best, 0);
addIllegal("one byte missing", "WrongLength", "length", seed, best.slice(1), best.length);
addIllegal("one byte too many", "WrongLength", "length", seed, [...best, 0], best.length);
addIllegal("a window that does not exist", "NoSuchCell", "cell 1", seed, [0, CELLS, 0]);
addIllegal("a press after the end", "AlreadySolved", `over ${best.length}`, seed, [...best, 0]);
addIllegal("a light still on", "NotSolved", "unsolved", seed, best.slice(1));
addIllegal("the run of another player", "NotSolved", "unsolved", seedOf("two"), best);

const line = (vector) => `    ${JSON.stringify(vector)}`;
writeFileSync(
  new URL("lights-out.json", import.meta.url),
  `{
  "source": "node contracts/vectors/generate-lights-out.mjs",
  "maxMoves": ${MAX_MOVES},
  "legal": [
${legal.map(line).join(",\n")}
  ],
  "illegal": [
${illegal.map(line).join(",\n")}
  ]
}
`,
);
console.log(`${legal.length} legal runs and ${illegal.length} illegal ones`);
