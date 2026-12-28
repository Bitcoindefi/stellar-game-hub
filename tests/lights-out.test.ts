import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import * as rules from "@/lib/replay/engine-lights-out";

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
  legal: (Run & { score: number; badges: number; over: boolean })[];
  illegal: (Run & { error: string; js: string })[];
}

/** Las mismas partidas que corre el contrato compilado (contracts/end-to-end/tests/vectors.rs). */
const vectors: Vectors = JSON.parse(read("contracts/vectors/lights-out.json"));
const bytesOf = (run: Run) => new Uint8Array(Buffer.from(run.moves, "hex"));

describe("las reglas de Apagón", () => {
  it.each(vectors.legal)("$name", (run) => {
    expect(rules.replay(run.seed, bytesOf(run), run.count)).toMatchObject({ score: run.score, badges: run.badges, over: run.over, count: run.count });
  });

  it.each(vectors.illegal)("rechaza: $name", (run) => {
    expect(() => rules.replay(run.seed, bytesOf(run), run.count)).toThrow(new Error(run.js));
  });

  it("jugar de a una da lo mismo que volver a jugar", () => {
    for (const run of vectors.legal) {
      const game = rules.create(run.seed);
      for (const cell of bytesOf(run)) expect(rules.move(game, cell)).toBe(true);
      expect([game.lights, rules.score(game)]).toEqual([0, run.score]);
      expect(rules.move(game, 0), "después del final").toBe(false);
    }
  });

  it("una ventana cambia sus vecinas y ninguna más", () => {
    const cells = (bits: number) => Array.from({ length: rules.CELLS }, (_, i) => i).filter((i) => (bits >> i) & 1);
    expect(cells(rules.flips(0))).toEqual([0, 1, 5]);
    expect(cells(rules.flips(12))).toEqual([7, 11, 12, 13, 17]);
    expect(cells(rules.flips(24))).toEqual([19, 23, 24]);
    // La punta de una fila no toca la fila siguiente.
    expect(cells(rules.flips(4))).toEqual([3, 4, 9]);
  });

  it("el tope de toques es el mismo en las reglas, el contrato y los vectores", () => {
    const contract = /const MAX_PRESSES: u32 = (\d+);/.exec(read("contracts/examples/lights-out/src/lib.rs"))?.[1];
    expect(Number(contract)).toBe(rules.MAX_MOVES);
    expect(vectors.maxMoves).toBe(rules.MAX_MOVES);
  });

  it("el juego carga una copia exacta de las reglas", () => {
    expect(read("public/games/apagon/rules.js")).toBe(read("src/lib/replay/engine-lights-out.js"));
  });
});
