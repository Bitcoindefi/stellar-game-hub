import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { closesAt, countdown, dayOf, liveStreak, verifiableUntil } from "@/lib/daily/days";
import { continuesRun, isMoveCount, isPackedMoves, movesFromText, movesToText, replayRun } from "@/lib/daily/moves";
import * as engine from "@/lib/replay/engine-2048";
import { autoplay } from "@/lib/stellar/arcade-fake";

const SEED = "00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff";

describe("las jugadas como texto", () => {
  it("van y vuelven sin perder nada, con cualquier largo", () => {
    for (let length = 1; length <= 40; length++) {
      const bytes = Uint8Array.from({ length }, (_, i) => (i * 97 + length) & 255);
      const text = movesToText(bytes);
      expect(text).toMatch(/^[A-Za-z0-9_-]+$/);
      expect(movesFromText(text)).toEqual(bytes);
    }
  });

  it("el largo tiene que ser el exacto de esa cantidad de jugadas", () => {
    const run = autoplay(SEED, 133);
    expect(isPackedMoves(run.moves, run.count)).toBe(true);
    expect(isPackedMoves(run.moves, run.count + 4)).toBe(false);
    expect(isPackedMoves(`${run.moves}A`, run.count)).toBe(false);
    expect(isPackedMoves(`${run.moves.slice(0, -1)}=`, run.count)).toBe(false);
    expect(isPackedMoves(12, 1)).toBe(false);
  });

  it("de una a ocho mil jugadas, como el contrato", () => {
    for (const ok of [1, 2, 8000]) expect(isMoveCount(ok), String(ok)).toBe(true);
    for (const bad of [0, -1, 8001, 1.5, Number.NaN, "3", null]) expect(isMoveCount(bad), String(bad)).toBe(false);
  });
});

describe("volver a jugar una partida", () => {
  const run = autoplay(SEED, 200);

  it("da el mismo puntaje que al jugarla", () => {
    expect(replayRun(SEED, run.moves, run.count)).toMatchObject({ score: run.score, count: run.count });
  });

  it("en el tablero de otra persona no vale", () => {
    expect(replayRun(SEED.replace(/^00/, "ff"), run.moves, run.count)).toBeNull();
  });

  it("con una jugada que no mueve nada, un largo mal o basura, tampoco", () => {
    expect(replayRun(SEED, movesToText(new Uint8Array(50)), 200)).toBeNull();
    expect(replayRun(SEED, run.moves, run.count + 1)).toBeNull();
    expect(replayRun(SEED, "***", 3)).toBeNull();
    expect(replayRun("corta", run.moves, run.count)).toBeNull();
  });

  it("reconoce una partida que siguió", () => {
    const moves = engine.decodeMoves(movesFromText(run.moves), run.count);
    const start = { moves: movesToText(engine.encodeMoves(moves.slice(0, 77))), count: 77 };
    expect(continuesRun(run, start)).toBe(true);
    expect(continuesRun(start, run)).toBe(false);
    const other = { moves: movesToText(engine.encodeMoves(moves.slice(0, 76).concat((moves[76] + 1) % 4))), count: 77 };
    expect(continuesRun(run, other)).toBe(false);
  });
});

describe("el calendario", () => {
  const noon = Date.UTC(2026, 11, 28, 12);
  it("el día cambia a medianoche UTC y se puede verificar una hora más", () => {
    const day = dayOf(noon);
    expect(closesAt(day)).toBe(Date.UTC(2026, 11, 29));
    expect(dayOf(closesAt(day) - 1)).toBe(day);
    expect(dayOf(closesAt(day))).toBe(day + 1);
    expect(verifiableUntil(day)).toBe(Date.UTC(2026, 11, 29, 1));
  });
  it("la cuenta regresiva no da negativo", () => {
    expect(countdown(3_661_000)).toBe("01:01:01");
    expect(countdown(86_400_000)).toBe("24:00:00");
    expect(countdown(-5)).toBe("00:00:00");
  });
  it("una racha se corta si no se jugó ni hoy ni ayer", () => {
    expect(liveStreak({ streak: 4, lastDay: 100 }, 100)).toBe(4);
    expect(liveStreak({ streak: 4, lastDay: 100 }, 101)).toBe(4);
    expect(liveStreak({ streak: 4, lastDay: 100 }, 102)).toBe(0);
    expect(liveStreak(null, 102)).toBe(0);
  });
});

it("la página de prueba usa una copia exacta del motor", () => {
  const file = (p: string) => readFileSync(path.join(import.meta.dirname, "..", p), "utf8");
  expect(file("public/games/_diario/engine-2048.js")).toBe(file("src/lib/replay/engine-2048.js"));
});
