import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dayOf } from "@/lib/daily/days";
import { replayRun } from "@/lib/daily/moves";
import { FAKE_MARK, autoplay, autoplayLights, fakeArcade } from "@/lib/stellar/arcade-fake";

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
      expect(replayRun("2048", seed, run.moves, run.count)?.score).toBe(row.score);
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

  it("los tableros de un día recién abierto se leen un ledger después, y hasta entonces no se acepta nada", async () => {
    vi.stubGlobal("window", { localStorage: { getItem: () => "unopened" } });
    const arcade = fakeArcade();
    const day = dayOf(Date.now());
    const soon = <T>(promise: Promise<T>) => vi.advanceTimersByTimeAsync(600).then(() => promise);
    const opening = arcade.openDay();
    await vi.advanceTimersByTimeAsync(4000);
    await opening;
    expect(await soon(arcade.boardSeed("R", day, "GA"))).toBeNull();
    const early = arcade.prepare(signer, { rules: "R", day, moves: "AA", count: 1, score: 0 }).catch((e) => e.code);
    expect(await soon(early)).toBe("day_not_open");
    await vi.advanceTimersByTimeAsync(5000);
    expect(await soon(arcade.boardSeed("R", day, "GA"))).toMatch(/^[0-9a-f]{64}$/);
    vi.unstubAllGlobals();
  });

  it("si el tablero no aparece después de abrir el día, se insiste y recién ahí se da por fallado", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("NEXT_PUBLIC_SGH_FAKE_ARCADE", "1");
    vi.resetModules();
    const { getArcade } = await import("@/lib/stellar/arcade");
    const { dealBoard } = await import("@/lib/daily/board");
    const arcade = (await getArcade())!;
    vi.spyOn(arcade, "openDay").mockResolvedValue();
    const seed = vi.spyOn(arcade, "boardSeed").mockResolvedValue(null);
    const started = Date.now();
    const failed = dealBoard("2048", "GA").catch((e) => ({ code: e.code, after: Date.now() - started }));
    const { code, after } = (await now(failed)) as { code: string; after: number };
    expect(code).toBe("day_not_open");
    expect(after).toBeGreaterThanOrEqual(10_000);
    // Un corte en el medio no lo corta: alcanza con que conteste después.
    seed.mockReset().mockResolvedValueOnce(null).mockRejectedValueOnce(new Error("red")).mockResolvedValueOnce(null).mockResolvedValueOnce("ab".repeat(32));
    expect((await now(dealBoard("2048", "GA"))).seed).toBe("ab".repeat(32));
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

  it("cada juego tiene su tablero, su tabla y su perfil", async () => {
    const arcade = fakeArcade();
    const day = dayOf(Date.now());
    const [tiles, lights] = [arcade.rulesOf("2048")!, arcade.rulesOf("apagon")!];
    const seed = (await now(arcade.boardSeed(lights, day, signer.address)))!;
    expect(seed).not.toBe(await now(arcade.boardSeed(tiles, day, signer.address)));
    const top = await now(arcade.top(lights, day));
    expect(Math.max(...top.map((row) => row.score))).toBe(100);
    const prepared = await now(arcade.prepare(signer, { rules: lights, day, ...autoplayLights(seed, 0) }));
    expect(await now(prepared.send(() => {}))).toMatchObject({ score: 100, newBadges: 1 });
    expect(await now(arcade.profile(lights, signer.address))).toMatchObject({ best: 100, runs: 1, badges: 1 });
    expect(await now(arcade.profile(tiles, signer.address))).toBeNull();
  });
});
