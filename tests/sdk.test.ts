// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { parseHubMessage } from "@/lib/hub-protocol";

const SDK = readFileSync(path.resolve(import.meta.dirname, "..", "public", "sdk", "hub-sdk.js"), "utf8");

type Hub = {
  embedded: boolean;
  onInit: (fn: (data: unknown) => void) => void;
  score: (n: unknown) => void;
  gameOver: (n: unknown) => void;
  achievement: (id: unknown) => void;
  submitRun: (run: unknown) => void;
  onVerified: (fn: (data: unknown) => void) => void;
};

/** Corre el SDK como lo haría un juego: con su propio `window` y un padre. */
function runSdk(embedded: boolean) {
  const posted: unknown[] = [];
  const listeners: ((e: { source: unknown; data: unknown }) => void)[] = [];
  const parent = { postMessage: (msg: unknown) => posted.push(msg) };
  const win: Record<string, unknown> = {
    addEventListener: (_: string, fn: (e: { source: unknown; data: unknown }) => void) => listeners.push(fn),
    btoa,
  };
  win.parent = embedded ? parent : win;
  new Function("window", "console", SDK)(win, console);
  const receive = (data: unknown, source: unknown = parent) => listeners.forEach((fn) => fn({ source, data }));
  return { hub: win.StellarHub as Hub, posted, receive };
}

describe("SDK del hub", () => {
  it("fuera del hub no manda nada y no rompe", () => {
    const { hub, posted } = runSdk(false);
    expect(hub.embedded).toBe(false);
    hub.score(10);
    hub.gameOver(10);
    hub.achievement("x");
    expect(posted).toEqual([]);
  });

  it("adentro del hub avisa que está listo y manda mensajes que el launcher entiende", () => {
    const { hub, posted } = runSdk(true);
    hub.score("120");
    hub.gameOver(300);
    hub.achievement("score-500");
    expect(posted).toEqual([
      { type: "sgh:ready" },
      { type: "sgh:score", value: 120 },
      { type: "sgh:gameover", score: 300 },
      { type: "sgh:achievement", id: "score-500" },
    ]);
    for (const msg of posted) expect(parseHubMessage(msg, "2048"), JSON.stringify(msg)).not.toBeNull();
  });

  it("entrega los datos del jugador, también a quien se suscribe tarde", () => {
    const { hub, receive } = runSdk(true);
    const early = vi.fn();
    hub.onInit(early);
    receive({ type: "sgh:init", player: { name: "Ana", address: "GABC" }, gameId: "kalien" });
    const late = vi.fn();
    hub.onInit(late);
    const expected = { player: { name: "Ana", address: "GABC" }, gameId: "kalien" };
    expect(early).toHaveBeenCalledWith(expected);
    expect(late).toHaveBeenCalledWith(expected);
  });

  it("ignora mensajes que no vienen del hub", () => {
    const { hub, receive } = runSdk(true);
    const handler = vi.fn();
    hub.onInit(handler);
    receive({ type: "sgh:init", player: { name: "Intruso", address: null } }, { otra: "ventana" });
    expect(handler).not.toHaveBeenCalled();
  });
});

describe("SDK del hub: partidas verificadas", () => {
  const player = { name: "Ana", address: "GABC" };
  const seed = "ab".repeat(32);
  const daily = { day: 20814, seed, closesAt: 1_798_416_000_000 };
  const replay = { seed, moves: "5A", count: 4, player: "GABC" };

  const init = (extra: object) => {
    const { hub, receive } = runSdk(true);
    const handler = vi.fn();
    hub.onInit(handler);
    receive({ type: "sgh:init", player, gameId: "2048", ...extra });
    return handler.mock.calls[0][0];
  };

  it("entrega el tablero del día y la partida para repetir", () => {
    expect(init({ daily, replay: null })).toStrictEqual({ player, gameId: "2048", daily, replay: null });
    expect(init({ daily: null, replay })).toStrictEqual({ player, gameId: "2048", daily: null, replay });
  });

  it("un juego que no los usa recibe exactamente lo mismo que antes", () => {
    expect(init({})).toStrictEqual({ player, gameId: "2048" });
  });

  it("lo que no tiene la forma acordada llega como null", () => {
    for (const bad of [undefined, 7, {}, { ...daily, seed: "zz" }, { ...daily, day: 1.5 }, { ...daily, closesAt: "hoy" }]) {
      expect(init({ daily: bad }).daily, JSON.stringify(bad)).toBeNull();
    }
    for (const bad of [undefined, "x", { ...replay, seed: seed.slice(1) }, { ...replay, moves: [1] }, { ...replay, count: "4" }]) {
      expect(init({ replay: bad }).replay, JSON.stringify(bad)).toBeNull();
    }
  });

  it("si el tablero no estaba, un segundo init lo trae; ningún otro repetido cuenta", () => {
    const { hub, receive } = runSdk(true);
    const handler = vi.fn();
    hub.onInit(handler);
    const send = (extra: object) => receive({ type: "sgh:init", player, gameId: "2048", ...extra });
    send({ daily: null, replay: null });
    send({ daily: null, replay });
    send({ daily: { ...daily, seed: "corta" }, replay: null });
    expect(handler).toHaveBeenCalledTimes(1);
    // Un juego que carga lento se suscribe cuando el primero ya llegó: el segundo también es para él.
    const late = vi.fn();
    hub.onInit(late);
    send({ daily, replay: null });
    expect(late).toHaveBeenCalledTimes(2);
    expect(late).toHaveBeenLastCalledWith({ player, gameId: "2048", daily, replay: null });
    expect(handler).toHaveBeenCalledTimes(2);
    expect(handler).toHaveBeenLastCalledWith({ player, gameId: "2048", daily, replay: null });
    send({ daily: { ...daily, day: 20815 }, replay: null });
    expect(handler).toHaveBeenCalledTimes(2);
  });

  it("manda la partida con las jugadas en base64url sin relleno", () => {
    const { hub, posted } = runSdk(true);
    hub.submitRun({ day: 20814, moves: Uint8Array.of(0xfb, 0xff, 0xfe, 0x01), count: 13, score: 120 });
    hub.submitRun({ day: 20814, moves: "5A", count: 4, score: 8 });
    expect(posted.slice(1)).toEqual([
      { type: "sgh:run", day: 20814, moves: "-__-AQ", count: 13, score: 120 },
      { type: "sgh:run", day: 20814, moves: "5A", count: 4, score: 8 },
    ]);
  });
});

/** El SDK con MessageChannel, como en un navegador: el init puede llegar por el puerto. */
function runSdkWithChannel() {
  const posted: { msg: unknown; target: unknown; transfer: unknown }[] = [];
  const listeners: ((e: { source: unknown; data: unknown }) => void)[] = [];
  const ports: { onmessage: ((e: { data: unknown }) => void) | null; name: string }[] = [];
  class FakeChannel {
    port1 = { onmessage: null as ((e: { data: unknown }) => void) | null, name: "port1" };
    port2 = { onmessage: null, name: "port2" };
    constructor() {
      ports.push(this.port1);
    }
  }
  const parent = {
    postMessage: (msg: unknown, target: unknown, transfer?: unknown) => posted.push({ msg, target, transfer }),
  };
  const win: Record<string, unknown> = {
    addEventListener: (_: string, fn: (e: { source: unknown; data: unknown }) => void) => listeners.push(fn),
    MessageChannel: FakeChannel,
  };
  win.parent = parent;
  new Function("window", "console", SDK)(win, console);
  const viaPort = (data: unknown) => ports[0].onmessage?.({ data });
  const viaWindow = (data: unknown) => listeners.forEach((fn) => fn({ source: parent, data }));
  return { hub: win.StellarHub as Hub, posted, viaPort, viaWindow };
}

describe("SDK del hub: canal privado para el init", () => {
  it("manda sgh:ready con un MessagePort transferido", () => {
    const { posted } = runSdkWithChannel();
    expect(posted).toHaveLength(1);
    expect(posted[0].msg).toEqual({ type: "sgh:ready" });
    expect(posted[0].transfer).toEqual([{ onmessage: null, name: "port2" }]);
    expect(parseHubMessage(posted[0].msg)).toEqual({ type: "sgh:ready" });
  });

  it("acepta el init por el puerto (origen opaco) y una sola vez", () => {
    const { hub, viaPort, viaWindow } = runSdkWithChannel();
    const handler = vi.fn();
    hub.onInit(handler);
    viaPort({ type: "sgh:init", player: { name: "Ana", address: "GABC" }, gameId: "x" });
    viaWindow({ type: "sgh:init", player: { name: "Otra", address: "GXYZ" }, gameId: "x" });
    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler).toHaveBeenCalledWith({ player: { name: "Ana", address: "GABC" }, gameId: "x" });
  });

  it("también lo acepta por postMessage del padre (juego con origen propio)", () => {
    const { hub, viaWindow } = runSdkWithChannel();
    const handler = vi.fn();
    hub.onInit(handler);
    viaWindow({ type: "sgh:init", player: { name: "Ana", address: null }, gameId: "x" });
    expect(handler).toHaveBeenCalledWith({ player: { name: "Ana", address: null }, gameId: "x" });
  });

  it("ignora por el puerto lo que no es un init", () => {
    const { hub, viaPort } = runSdkWithChannel();
    const handler = vi.fn();
    hub.onInit(handler);
    viaPort({ type: "sgh:score", value: 1 });
    viaPort(null);
    expect(handler).not.toHaveBeenCalled();
  });

  it("avisa al juego cuando el contrato confirmó su partida, y sólo si lo dice el hub", () => {
    const { hub, receive } = runSdk(true);
    const seen = vi.fn();
    hub.onVerified(seen);
    receive({ type: "sgh:verified", day: 20814, count: 150, score: "1420" });
    receive({ type: "sgh:verified", day: 20814, score: 1420 });
    receive({ type: "sgh:verified", day: 20814, count: 150, score: 1420 }, {});
    expect(seen).not.toHaveBeenCalled();
    receive({ type: "sgh:verified", day: 20814, count: 150, score: 1420, extra: 1 });
    expect(seen.mock.calls).toEqual([[{ day: 20814, count: 150, score: 1420, simulated: false }]]);
    receive({ type: "sgh:verified", day: 20814, count: 150, score: 1420, simulated: true });
    expect(seen).toHaveBeenLastCalledWith(expect.objectContaining({ simulated: true }));
  });
});
