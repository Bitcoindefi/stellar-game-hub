import { describe, expect, it } from "vitest";
import { closesAt, verifiableUntil } from "@/lib/daily/days";
import { movesFromText, movesToText } from "@/lib/daily/moves";
import { dropExpired, parseRuns, withRun, type NewRun, type StoredRun } from "@/lib/daily/runs";
import * as engine from "@/lib/replay/engine-2048";
import { autoplay } from "@/lib/stellar/arcade-fake";

const seed = "cd".repeat(32);
const full = autoplay(seed, 160);
const DAY = 20_815;

function run(count: number, change: Partial<NewRun> = {}): NewRun {
  const moves = engine.decodeMoves(movesFromText(full.moves), full.count).slice(0, count);
  const packed = engine.encodeMoves(moves);
  return {
    gameId: "2048", arcade: "C1", rules: "R1", player: "G1", day: DAY, seed, moves: movesToText(packed), count,
    score: engine.replay(seed, packed, count).score, over: false, savedAt: 1_000 + count, ...change,
  };
}

describe("las partidas guardadas en el dispositivo", () => {
  it("la misma partida con más jugadas reemplaza a la anterior", () => {
    const a = withRun([], run(80));
    const b = withRun(a.list, run(120));
    expect(b.list.map((r) => r.count)).toEqual([120]);
  });

  it("dos veces la misma no se duplica", () => {
    const a = withRun([], run(80));
    const b = withRun(a.list, run(80, { savedAt: 9 }));
    expect(b.list).toBe(a.list);
    expect(b.stored).toBe(a.stored);
  });

  it("una de otra cuenta, otro día u otro contrato no pisa nada", () => {
    let list = withRun([], run(80)).list;
    for (const change of [{ player: "G2" }, { day: DAY + 1 }, { arcade: "C2" }]) list = withRun(list, run(120, change)).list;
    expect(list).toHaveLength(4);
  });

  it("una ya enviada o verificada no se borra aunque la partida siga", () => {
    const { list, stored } = withRun([], run(80));
    for (const state of ["sent", "verified"] as const) {
      expect(withRun(list.map((r) => (r === stored ? { ...r, state } : r)), run(120)).list).toHaveLength(2);
    }
  });

  it("vence una hora después de que cierra su día, y no antes", () => {
    const { list } = withRun([], run(80));
    expect(dropExpired(list, closesAt(DAY) + 1)).toBe(list);
    expect(dropExpired(list, verifiableUntil(DAY) - 1)).toBe(list);
    expect(dropExpired(list, verifiableUntil(DAY))).toEqual([]);
  });

  it("al llenarse sale primero una verificada, y nunca la recién terminada", () => {
    const base = withRun([], run(80)).stored;
    const many: StoredRun[] = Array.from({ length: 60 }, (_, i) => ({ ...base, id: `n${i}`, player: `P${i}`, score: 500 + i, state: i === 30 ? "verified" : "saved" }));
    const { list, stored } = withRun(many, run(4));
    expect(list).toHaveLength(60);
    expect(list).toContain(stored);
    expect(list.some((r) => r.id === "n30")).toBe(false);
  });

  it("un storage tocado a mano no rompe nada", () => {
    for (const raw of [null, "", "{", "5", "{}", "[null, 3, {}]"]) expect(parseRuns(raw), String(raw)).toEqual([]);
    const { list } = withRun([], run(80));
    expect(parseRuns(JSON.stringify([...list, { id: 4 }]))).toEqual(list);
  });
});
