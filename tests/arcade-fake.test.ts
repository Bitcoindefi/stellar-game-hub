import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dayOf } from "@/lib/daily/days";
import { replayRun } from "@/lib/daily/moves";
import { FAKE_MARK, autoplay, fakeArcade } from "@/lib/stellar/arcade-fake";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
  vi.useRealTimers();
});

describe("el arcade falso no se puede prender en producción", () => {
  const load = async (nodeEnv: string, flag: string) => {
    vi.stubEnv("NODE_ENV", nodeEnv);
    vi.stubEnv("NEXT_PUBLIC_SGH_FAKE_ARCADE", flag);
    vi.stubEnv("NEXT_PUBLIC_SGH_DEV_GAMES", "1");
    vi.resetModules();
    const arcade = await import("@/lib/stellar/arcade");
    const { dailyGame } = await import("@/lib/daily/game");
    return { arcade, dailyGame, client: await arcade.getArcade() };
  };

  it("en producción, con todas las variables puestas, sigue apagado", async () => {
    for (const flag of ["1", "true", "yes"]) {
      const { arcade, client } = await load("production", flag);
      expect(arcade.FAKE_ARCADE).toBe(false);
      expect(arcade.ARCADE_ON).toBe(arcade.ARCADE_ADDRESSES !== null);
      expect(client?.id).not.toBe(FAKE_MARK);
    }
  });

  it("en desarrollo, sólo con la variable", async () => {
    expect((await load("development", "")).arcade.FAKE_ARCADE).toBe(false);
    const on = await load("development", "1");
    expect(on.arcade.FAKE_ARCADE).toBe(true);
    expect(on.client?.id).toBe(FAKE_MARK);
    expect(on.dailyGame).not.toBeNull();
  });
});

describe("el arcade falso sigue las reglas", () => {
  beforeEach(() => vi.useFakeTimers());
  const now = <T>(promise: Promise<T>) => vi.advanceTimersByTimeAsync(20_000).then(() => promise);
  const signer = { kind: "wallet" as const, address: "GPRUEBA" };

  it("cada cuenta tiene su tablero, y las partidas de la tabla se pueden volver a jugar", async () => {
    const arcade = fakeArcade();
    const day = dayOf(Date.now());
    const [a, b] = [await now(arcade.boardSeed("R", day, "GA")), await now(arcade.boardSeed("R", day, "GB"))];
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(a).not.toBe(b);
    const top = await now(arcade.top("R", day));
    expect(top.map((r) => r.score)).toEqual(top.map((r) => r.score).sort((x, y) => y - x));
    for (const row of top.slice(0, 3)) {
      const seed = (await now(arcade.boardSeed("R", day, row.player)))!;
      const run = (await now(arcade.run("R", day, row.player)))!;
      expect(replayRun(seed, run.moves, run.count)?.score).toBe(row.score);
    }
  });

  it("dos pantallas que abren el día a la vez lo abren una sola vez", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("NEXT_PUBLIC_SGH_FAKE_ARCADE", "1");
    vi.stubGlobal("window", { localStorage: { getItem: () => "unopened" } });
    vi.resetModules();
    const { getArcade } = await import("@/lib/stellar/arcade");
    const { dealBoard } = await import("@/lib/daily/board");
    const openDay = vi.spyOn((await getArcade())!, "openDay");
    const onOpening = vi.fn();
    const [a, b] = await now(Promise.all([dealBoard("2048", "GA", { onOpening }), dealBoard("2048", "GB", { onOpening })]));
    expect(openDay).toHaveBeenCalledTimes(1);
    expect(onOpening).toHaveBeenCalledTimes(2);
    expect(a.seed).not.toBe(b.seed);
    // Con el día ya abierto no se manda nada más.
    await now(dealBoard("2048", "GA"));
    expect(openDay).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });

  it("recién abierto el día, espera al ledger siguiente para leer el tablero", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("NEXT_PUBLIC_SGH_FAKE_ARCADE", "1");
    vi.resetModules();
    const { getArcade } = await import("@/lib/stellar/arcade");
    const { dealBoard } = await import("@/lib/daily/board");
    const arcade = (await getArcade())!;
    const openDay = vi.spyOn(arcade, "openDay").mockResolvedValue();
    const boardSeed = vi.spyOn(arcade, "boardSeed").mockResolvedValue("ab".repeat(32));
    for (let i = 0; i < 4; i++) boardSeed.mockResolvedValueOnce(null);
    expect((await now(dealBoard("2048", "GA"))).seed).toBe("ab".repeat(32));
    expect(openDay).toHaveBeenCalledTimes(1);
    expect(boardSeed).toHaveBeenCalledTimes(5);
    // Si no aparece nunca, lo dice en vez de quedarse esperando.
    boardSeed.mockReset().mockResolvedValue(null);
    const late = dealBoard("2048", "GA").catch((e: { code: string }) => e.code);
    expect(await now(late)).toBe("day_not_open");
  });

  it("verifica, arma la racha y deja la mejor", async () => {
    const arcade = fakeArcade();
    const day = dayOf(Date.now());
    const seed = (await now(arcade.boardSeed("R", day, signer.address)))!;
    const send = async (length: number) => {
      const run = autoplay(seed, length);
      const prepared = await now(arcade.prepare(signer, { rules: "R", day, ...run }));
      return now(prepared.send(() => {}));
    };
    expect(await send(150)).toMatchObject({ bestToday: true, streak: 1 });
    expect(await send(40)).toMatchObject({ bestToday: false, streak: 1 });
    expect(await now(arcade.profile("R", signer.address))).toMatchObject({ runs: 2, streak: 1, lastDay: day });
  });
});
