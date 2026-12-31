import { describe, expect, it } from "vitest";
import { hubGames } from "@/lib/games/hub-games";
import { acceptsRun, canPlayDaily, frameMessageDecision, freshFrameDoc } from "@/lib/games/frame-policy";
import type { GameManifest } from "@/lib/games/types";
import { hubInit, parseHubMessage } from "@/lib/hub-protocol";
import { autoplay } from "@/lib/stellar/arcade-fake";

const run = autoplay("ab".repeat(32), 90);
const message = { type: "sgh:run", day: 20_815, moves: run.moves, count: run.count, score: run.score };

describe("sgh:run", () => {
  it("con la forma acordada, pasa y no arrastra nada más", () => {
    expect(parseHubMessage({ ...message, player: "G...", extra: 1 }, "2048")).toEqual(message);
  });

  it("si el hub no sabe de qué juego es, o no es la de ese juego, se descarta", () => {
    expect(parseHubMessage(message)).toBeNull();
    expect(parseHubMessage(message, "panal")).toBeNull();
    // Las de 2048 ocupan dos bits por jugada, y las de Apagón, un byte.
    expect(parseHubMessage(message, "apagon")).toBeNull();
  });

  it("con cualquier otra forma, se descarta", () => {
    const bad: Record<string, unknown>[] = [
      { day: -1 }, { day: 1.5 }, { day: "20815" }, { day: undefined },
      { count: 0 }, { count: 8001 }, { count: run.count + 8 }, { count: "90" },
      { moves: "" }, { moves: null }, { moves: `${run.moves}==` }, { moves: run.moves.slice(1) }, { moves: "<".repeat(run.moves.length) }, { moves: "A".repeat(1_000_000) },
      { score: -1 }, { score: 1.5 }, { score: Number.NaN }, { score: "10" }, { score: undefined },
    ];
    for (const change of bad) expect(parseHubMessage({ ...message, ...change }, "2048"), JSON.stringify(change).slice(0, 60)).toBeNull();
  });
});

describe("a quién se le acepta una partida", () => {
  const hosted: GameManifest = {
    ...hubGames[0],
    id: "alojado",
    entry: "/games/alojado/index.html",
    origin: "third-party",
    sdk: true,
    hostedSdk: true,
  };
  const answered = { loads: 1, readyAnswered: true };
  const dealt = { day: 20_815 };

  it("a un juego propio que sirve el hub, sin nada más que el SDK", () => {
    expect(canPlayDaily({ ...hosted, origin: "original", hostedSdk: undefined })).toBe(true);
    expect(canPlayDaily({ ...hosted, origin: "original", hostedSdk: undefined, sdk: false })).toBe(false);
    expect(canPlayDaily({ ...hosted, origin: "community-build" })).toBe(false);
  });

  it("de los de terceros, sólo a un build alojado con sdk y hostedSdk", () => {
    expect(canPlayDaily(hosted)).toBe(true);
    expect(canPlayDaily({ ...hosted, sdk: false })).toBe(false);
    expect(canPlayDaily({ ...hosted, hostedSdk: undefined })).toBe(false);
    expect(canPlayDaily({ ...hosted, entry: "https://juego.example/", openSource: undefined })).toBe(false);
  });

  it("sólo en la partida diaria que repartió este launcher, y del mismo día", () => {
    expect(acceptsRun(hosted, dealt, answered, message)).toBe(true);
    expect(acceptsRun(hosted, null, answered, message), "sin tablero repartido, o en una repetición").toBe(false);
    expect(acceptsRun(hosted, { day: 20_814 }, answered, message), "otro día").toBe(false);
    expect(acceptsRun(hosted, dealt, freshFrameDoc(), message), "antes de recibir el tablero").toBe(false);
    expect(acceptsRun({ ...hosted, hostedSdk: undefined }, dealt, answered, message)).toBe(false);
  });

  it("un juego sin SDK no llega ni a hablar", () => {
    const frame = {};
    const input = { source: frame, frameWindow: frame, origin: "null", ports: 0, type: "sgh:run", messageOrigins: ["null"], doc: answered };
    expect(frameMessageDecision({ ...input, sdk: false })).toEqual({ accept: false });
    expect(frameMessageDecision({ ...input, sdk: true }).accept).toBe(true);
    expect(frameMessageDecision({ ...input, sdk: true, source: {} }).accept, "otra ventana").toBe(false);
    expect(frameMessageDecision({ ...input, sdk: true, doc: { loads: 2, readyAnswered: true } }).accept, "el iframe navegó a otra página").toBe(false);
  });
});

describe("sgh:init", () => {
  const base = { player: { name: "Ana", address: null }, gameId: "2048" };
  const daily = { day: 1, seed: "0".repeat(64), closesAt: 2 };

  it("un juego sin partidas verificadas recibe lo de siempre, sin las claves nuevas", () => {
    expect(hubInit(base, false, { daily })).toEqual({ type: "sgh:init", ...base });
  });
  it("uno con partidas verificadas recibe el tablero, la repetición o null", () => {
    expect(hubInit(base, true)).toEqual({ type: "sgh:init", ...base, daily: null, replay: null });
    expect(hubInit(base, true, { daily })).toEqual({ type: "sgh:init", ...base, daily, replay: null });
  });
});
