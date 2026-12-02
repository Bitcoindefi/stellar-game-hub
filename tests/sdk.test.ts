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
};

/** Corre el SDK como lo haría un juego: con su propio `window` y un padre. */
function runSdk(embedded: boolean) {
  const posted: unknown[] = [];
  const listeners: ((e: { source: unknown; data: unknown }) => void)[] = [];
  const parent = { postMessage: (msg: unknown) => posted.push(msg) };
  const win: Record<string, unknown> = {
    addEventListener: (_: string, fn: (e: { source: unknown; data: unknown }) => void) => listeners.push(fn),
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
    for (const msg of posted) expect(parseHubMessage(msg), JSON.stringify(msg)).not.toBeNull();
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
