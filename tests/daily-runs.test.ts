import { describe, expect, it } from "vitest";
import { closesAt, verifiableUntil } from "@/lib/daily/days";
import { movesFromText, movesToText } from "@/lib/daily/moves";
import { dropExpired, parseRuns, sendExpired, withRun, type NewRun, type StoredRun } from "@/lib/daily/runs";
import * as engine from "@/lib/replay/engine-2048";
import { rateLimit } from "@/lib/daily/limit";
import { SEND_EXPIRES_MS } from "@/lib/stellar/arcade";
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

  it("una enviada sin confirmar no sale nunca, ni siquiera con el lugar lleno", () => {
    const base = withRun([], run(80)).stored;
    const sent: StoredRun[] = Array.from({ length: 60 }, (_, i) => ({ ...base, id: `n${i}`, player: `P${i}`, score: i, state: "sent" }));
    const { list } = withRun(sent, run(4));
    expect(list).toHaveLength(61);
    // Con una sola guardada, sale esa aunque tenga más puntaje.
    const mixed = sent.map((r, i) => (i === 40 ? { ...r, state: "saved" as const, score: 9_999 } : r));
    expect(withRun(mixed, run(4)).list.filter((r) => r.state === "sent")).toHaveLength(59);
  });

  it("un envío se da por vencido a los 15 minutos, y uno sin hora cuenta desde que terminó la partida", () => {
    expect(sendExpired({ sentAt: 1_000, savedAt: 0 }, 1_000 + SEND_EXPIRES_MS)).toBe(false);
    expect(sendExpired({ sentAt: 1_000, savedAt: 0 }, 1_001 + SEND_EXPIRES_MS)).toBe(true);
    expect(sendExpired({ sentAt: undefined as never, savedAt: 0 }, 1 + SEND_EXPIRES_MS)).toBe(true);
  });

  it("un storage tocado a mano no rompe nada", () => {
    for (const raw of [null, "", "{", "5", "{}", "[null, 3, {}]"]) expect(parseRuns(raw), String(raw)).toEqual([]);
    const { list } = withRun([], run(80));
    expect(parseRuns(JSON.stringify([...list, { id: 4 }]))).toEqual(list);
  });
});

describe("el freno de partidas", () => {
  it("deja pasar cinco seguidas y después una cada tanto", () => {
    let now = 0;
    const allowed = rateLimit(5, 20_000, () => now);
    const count = (tries: number) => Array.from({ length: tries }, allowed).filter(Boolean).length;
    expect(count(80)).toBe(5);
    now = 19_999;
    expect(count(3)).toBe(0);
    now = 41_000;
    expect(count(9)).toBe(2);
    now = 10 * 60_000;
    expect(count(80)).toBe(5);
  });
});
