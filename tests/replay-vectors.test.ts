import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { MAX_MOVES, badges, create, decodeMoves, encodeMoves, move, replay } from "@/lib/replay/engine-2048.js";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = (file: string) => readFileSync(path.join(ROOT, file), "utf8");

interface Run {
  name: string;
  seed: string;
  count: number;
  moves: string;
}
interface Vectors {
  maxMoves: number;
  legal: (Run & { score: number; maxTile: number; badges: number; over: boolean })[];
  illegal: (Run & { error: string; js: string })[];
}

/** Las mismas partidas que corre el contrato compilado (contracts/end-to-end/tests/vectors.rs). */
const vectors: Vectors = JSON.parse(read("contracts/vectors/2048.json"));
const bytesOf = (run: Run) => new Uint8Array(Buffer.from(run.moves, "hex"));

describe("vectores compartidos de 2048", () => {
  it.each(vectors.legal)("$name", (run) => {
    const result = replay(run.seed, bytesOf(run), run.count);
    expect(result).toMatchObject({ score: run.score, maxTile: run.maxTile, badges: run.badges, over: run.over });
  });

  it.each(vectors.illegal)("rechaza: $name", (run) => {
    expect(() => replay(run.seed, bytesOf(run), run.count)).toThrow(new Error(run.js));
  });

  it("hay partidas cortas, largas y una en el tope", () => {
    const counts = vectors.legal.map((run) => run.count);
    expect(Math.min(...counts)).toBe(1);
    expect(counts.filter((count) => count > 2000).length).toBeGreaterThan(1);
    expect(Math.max(...counts)).toBe(MAX_MOVES);
  });

  it("jugar de a una da lo mismo que volver a jugar, y las jugadas van y vuelven", () => {
    for (const run of vectors.legal) {
      const moves = decodeMoves(bytesOf(run), run.count);
      expect(encodeMoves(moves)).toEqual(bytesOf(run));
      const game = create(run.seed);
      expect(moves.every((direction) => move(game, direction) !== null)).toBe(true);
      expect([game.score, game.count, badges(game.maxExponent)]).toEqual([run.score, run.count, run.badges]);
    }
  });
});

describe("el tope de jugadas", () => {
  it("es el mismo en el motor, en el contrato, en la especificación y en los vectores", () => {
    const contract = /const MAX_MOVES: u32 = ([\d_]+);/.exec(read("contracts/rules-2048/src/game.rs"))?.[1];
    const spec = /more than ([\d,]+) moves/.exec(read("docs/verified-runs.md"))?.[1];
    expect(Number(contract?.replaceAll("_", ""))).toBe(MAX_MOVES);
    expect(Number(spec?.replaceAll(",", ""))).toBe(MAX_MOVES);
    expect(vectors.maxMoves).toBe(MAX_MOVES);
  });
});
