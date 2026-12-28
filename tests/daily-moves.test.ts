import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { closesAt, countdown, dayOf, liveStreak, verifiableUntil } from "@/lib/daily/days";
import { continuesRun, isMoveCount, isPackedMoves, movesFromText, movesToText, replayRun } from "@/lib/daily/moves";
import { SAMPLE_LIGHTS } from "@/lib/daily/sample";
import * as engine from "@/lib/replay/engine-2048";
import * as lights from "@/lib/replay/engine-lights-out";
import { autoplay, autoplayLights } from "@/lib/stellar/arcade-fake";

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
    expect(isPackedMoves("2048", run.moves, run.count)).toBe(true);
    expect(isPackedMoves("2048", run.moves, run.count + 4)).toBe(false);
    expect(isPackedMoves("2048", `${run.moves}A`, run.count)).toBe(false);
    expect(isPackedMoves("2048", `${run.moves.slice(0, -1)}=`, run.count)).toBe(false);
    expect(isPackedMoves("2048", 12, 1)).toBe(false);
  });

  it("de una a ocho mil jugadas, como el contrato", () => {
    for (const ok of [1, 2, 8000]) expect(isMoveCount("2048", ok), String(ok)).toBe(true);
    for (const bad of [0, -1, 8001, 1.5, Number.NaN, "3", null]) expect(isMoveCount("2048", bad), String(bad)).toBe(false);
  });
});

describe("volver a jugar una partida", () => {
  const run = autoplay(SEED, 200);

  it("da el mismo puntaje que al jugarla", () => {
    expect(replayRun("2048", SEED, run.moves, run.count)).toMatchObject({ score: run.score, count: run.count });
  });

  it("en el tablero de otra persona no vale", () => {
    expect(replayRun("2048", SEED.replace(/^00/, "ff"), run.moves, run.count)).toBeNull();
  });

  it("con una jugada que no mueve nada, un largo mal o basura, tampoco", () => {
    expect(replayRun("2048", SEED, movesToText(new Uint8Array(50)), 200)).toBeNull();
    expect(replayRun("2048", SEED, run.moves, run.count + 1)).toBeNull();
    expect(replayRun("2048", SEED, "***", 3)).toBeNull();
    expect(replayRun("2048", "corta", run.moves, run.count)).toBeNull();
  });

  it("reconoce una partida que siguió", () => {
    const moves = engine.decodeMoves(movesFromText(run.moves), run.count);
    const start = { moves: movesToText(engine.encodeMoves(moves.slice(0, 77))), count: 77 };
    expect(continuesRun("2048", run, start)).toBe(true);
    expect(continuesRun("2048", start, run)).toBe(false);
    const other = { moves: movesToText(engine.encodeMoves(moves.slice(0, 76).concat((moves[76] + 1) % 4))), count: 77 };
    expect(continuesRun("2048", run, other)).toBe(false);
  });
});

describe("las partidas de Apagón", () => {
  const { solution } = lights.create(SEED);
  const cells = Array.from({ length: lights.CELLS }, (_, cell) => cell).filter((cell) => (solution >> cell) & 1);
  const text = (moves: number[]) => movesToText(Uint8Array.from(moves));

  it("un byte por toque, de uno a cien", () => {
    expect(isPackedMoves("apagon", text(cells), cells.length)).toBe(true);
    expect(isPackedMoves("apagon", text(cells), cells.length + 1)).toBe(false);
    expect(isMoveCount("apagon", 100)).toBe(true);
    expect(isMoveCount("apagon", 101)).toBe(false);
  });

  it("apagarlo justo vale 100 y da el logro; cada toque de más resta uno", () => {
    expect(replayRun("apagon", SEED, text(cells), cells.length)).toEqual({ score: 100, count: cells.length, over: true, badges: 1 });
    const slow = autoplayLights(SEED, 2);
    expect(replayRun("apagon", SEED, slow.moves, slow.count)).toMatchObject({ score: 96, badges: 0 });
  });

  it("si queda algo prendido, o sobra un toque, no vale", () => {
    expect(replayRun("apagon", SEED, text(cells.slice(1)), cells.length - 1)).toBeNull();
    expect(replayRun("apagon", SEED, text([...cells, 0]), cells.length + 1)).toBeNull();
    expect(replayRun("apagon", SEED, text([25]), 1)).toBeNull();
  });

  it("un juego sin reglas no tiene partidas que valgan", () => {
    expect(isMoveCount("panal", 1)).toBe(false);
    expect(replayRun("panal", SEED, text(cells), cells.length)).toBeNull();
  });

  it("la partida de muestra es una de las que juega el contrato en sus pruebas", () => {
    expect(replayRun("apagon", SAMPLE_LIGHTS.seed, SAMPLE_LIGHTS.moves, SAMPLE_LIGHTS.count)?.score).toBe(SAMPLE_LIGHTS.score);
    const { legal } = JSON.parse(readFileSync(path.join(import.meta.dirname, "../contracts/vectors/lights-out.json"), "utf8")) as { legal: { seed: string; moves: string }[] };
    expect(legal).toContainEqual(expect.objectContaining({ seed: SAMPLE_LIGHTS.seed, moves: Buffer.from(movesFromText(SAMPLE_LIGHTS.moves)).toString("hex") }));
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
