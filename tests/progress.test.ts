// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

const KEY = "sgh:progress:v1";

/** El store cachea en el módulo: cada test arranca con uno recién importado. */
async function load() {
  vi.resetModules();
  return import("@/lib/progress");
}

const read = () => JSON.parse(window.localStorage.getItem(KEY) ?? "{}");

beforeEach(() => {
  window.localStorage.clear();
});

describe("progreso del jugador", () => {
  it("cuenta las partidas y guarda cuándo fue la última", async () => {
    const { recordLaunch } = await load();
    recordLaunch("guest", "runa");
    recordLaunch("guest", "runa");
    const g = read().guest.runa;
    expect(g.plays).toBe(2);
    expect(g.lastPlayedAt).toBeGreaterThan(0);
    expect(g.bestScore).toBe(0);
  });

  it("sólo un puntaje mayor es récord, y se guarda redondeado hacia abajo", async () => {
    const { recordScore } = await load();
    expect(recordScore("guest", "kalien", 120.9)).toBe(true);
    expect(read().guest.kalien.bestScore).toBe(120);
    expect(recordScore("guest", "kalien", 120.5)).toBe(false);
    expect(recordScore("guest", "kalien", 90)).toBe(false);
    expect(recordScore("guest", "kalien", 121)).toBe(true);
    expect(read().guest.kalien.bestScore).toBe(121);
  });

  it("ignora puntajes que no son números finitos", async () => {
    const { recordScore } = await load();
    expect(recordScore("guest", "kalien", NaN)).toBe(false);
    expect(recordScore("guest", "kalien", Infinity)).toBe(false);
    expect(read().guest).toBeUndefined();
  });

  it("un logro se desbloquea una sola vez", async () => {
    const { recordAchievement } = await load();
    expect(recordAchievement("guest", "kalien", "score-500")).toBe(true);
    const first = read().guest.kalien.achievements["score-500"];
    expect(recordAchievement("guest", "kalien", "score-500")).toBe(false);
    expect(read().guest.kalien.achievements["score-500"]).toBe(first);
  });

  it("cada cuenta tiene su propio progreso", async () => {
    const { recordLaunch, recordScore } = await load();
    recordLaunch("guest", "runa");
    recordScore("GABC", "runa", 50);
    const store = read();
    expect(store.guest.runa.plays).toBe(1);
    expect(store.guest.runa.bestScore).toBe(0);
    expect(store.GABC.runa.bestScore).toBe(50);
    expect(store.GABC.runa.plays).toBe(0);
  });

  it("avisa a quien escucha cuando el progreso cambia", async () => {
    const { recordLaunch } = await load();
    const listener = vi.fn();
    window.addEventListener("sgh:progress-changed", listener);
    recordLaunch("guest", "runa");
    window.removeEventListener("sgh:progress-changed", listener);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("si el storage tiene basura, arranca de cero sin romperse", async () => {
    for (const junk of ["{no es json", "[1,2,3]", "null", '"texto"']) {
      window.localStorage.setItem(KEY, junk);
      const { recordLaunch } = await load();
      expect(() => recordLaunch("guest", "runa"), junk).not.toThrow();
      expect(read().guest.runa.plays, junk).toBe(1);
    }
  });
});
