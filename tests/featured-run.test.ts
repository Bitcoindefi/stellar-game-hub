import { beforeEach, describe, expect, it, vi } from "vitest";
import { movesToText } from "@/lib/daily/moves";
import { SAMPLE_RUN } from "@/lib/daily/sample";
import type { Arcade, Row, Run } from "@/lib/stellar/arcade";

/** La partida de la portada, con un contrato de mentira: qué día elige y cuándo prefiere no mostrar nada. */

const TODAY = 20_814;
const PLAYER = `G${"A".repeat(55)}`;
const moves = movesToText(Uint8Array.from(SAMPLE_RUN.moves.match(/../g)!, (byte) => parseInt(byte, 16)));

const chain = { tables: new Map<number, Row[]>(), score: SAMPLE_RUN.score as number, fail: false };
const arcade: Partial<Arcade> = {
  rulesOf: () => "reglas",
  day: async () => {
    if (chain.fail) throw new Error("sin red");
    return TODAY;
  },
  top: async (_, day) => chain.tables.get(day) ?? [],
  run: async (): Promise<Run> => ({ score: chain.score, count: SAMPLE_RUN.count, moves, over: false }),
  boardSeed: async () => SAMPLE_RUN.seed,
};

vi.mock("next/cache", () => ({ cacheLife: () => {} }));
vi.mock("@/lib/daily/game", () => ({ dailyGame: { id: "2048" } }));
vi.mock("@/lib/stellar/arcade", () => ({ ARCADE_ADDRESSES: {}, FAKE_ARCADE: false, getArcade: async () => arcade }));

const { featuredRun } = await import("@/lib/daily/featured");
const row = (score: number): Row => ({ player: PLAYER, score, count: SAMPLE_RUN.count });

describe("la partida que muestra la portada", () => {
  beforeEach(() => {
    chain.tables = new Map();
    chain.score = SAMPLE_RUN.score;
    chain.fail = false;
  });

  it("es la primera de la tabla de hoy", async () => {
    chain.tables.set(TODAY, [row(SAMPLE_RUN.score)]).set(TODAY - 1, [row(9_999)]);
    expect(await featuredRun("2048")).toEqual({ day: TODAY, player: PLAYER, score: SAMPLE_RUN.score, count: SAMPLE_RUN.count, seed: SAMPLE_RUN.seed, moves });
  });

  it("con la tabla de hoy vacía, la del último día con partidas", async () => {
    chain.tables.set(TODAY - 3, [row(SAMPLE_RUN.score)]);
    expect((await featuredRun("2048"))?.day).toBe(TODAY - 3);
  });

  it("no muestra nada si al volver a jugarla no da el puntaje del contrato", async () => {
    chain.tables.set(TODAY, [row(SAMPLE_RUN.score + 4)]);
    chain.score = SAMPLE_RUN.score + 4;
    expect(await featuredRun("2048")).toBeNull();
  });

  it("no muestra nada si nadie jugó en la semana o si la red falla", async () => {
    expect(await featuredRun("2048")).toBeNull();
    chain.fail = true;
    expect(await featuredRun("2048")).toBeNull();
  });
});
