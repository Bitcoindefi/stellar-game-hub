import { describe, expect, it } from "vitest";
import { parseHubMessage } from "@/lib/hub-protocol";

describe("mensajes del SDK", () => {
  it("acepta los cuatro mensajes válidos", () => {
    expect(parseHubMessage({ type: "sgh:ready" })).toEqual({ type: "sgh:ready" });
    expect(parseHubMessage({ type: "sgh:score", value: 120 })).toEqual({ type: "sgh:score", value: 120 });
    expect(parseHubMessage({ type: "sgh:achievement", id: "score-500" })).toEqual({ type: "sgh:achievement", id: "score-500" });
    expect(parseHubMessage({ type: "sgh:gameover", score: 9 })).toEqual({ type: "sgh:gameover", score: 9 });
  });

  it("acepta guardar una marca sin terminar la partida, sólo con un puntaje válido", () => {
    expect(parseHubMessage({ type: "sgh:record", score: 300 })).toEqual({ type: "sgh:record", score: 300 });
    for (const score of ["300", -1, NaN, undefined]) expect(parseHubMessage({ type: "sgh:record", score }), String(score)).toBeNull();
  });

  it("un fin de partida sin puntaje válido se acepta, pero sin puntaje", () => {
    expect(parseHubMessage({ type: "sgh:gameover" })).toEqual({ type: "sgh:gameover", score: undefined });
    expect(parseHubMessage({ type: "sgh:gameover", score: "999" })).toEqual({ type: "sgh:gameover", score: undefined });
  });

  it("descarta puntajes que no son números finitos y no negativos", () => {
    for (const value of ["120", null, NaN, Infinity, -1, {}, undefined]) {
      expect(parseHubMessage({ type: "sgh:score", value }), String(value)).toBeNull();
    }
  });

  it("descarta logros sin id, con id vacío o desmedido", () => {
    expect(parseHubMessage({ type: "sgh:achievement" })).toBeNull();
    expect(parseHubMessage({ type: "sgh:achievement", id: "" })).toBeNull();
    expect(parseHubMessage({ type: "sgh:achievement", id: 7 })).toBeNull();
    expect(parseHubMessage({ type: "sgh:achievement", id: "x".repeat(65) })).toBeNull();
  });

  it("un link para abrir en otra pestaña: sólo http(s), sin credenciales ni largos absurdos", () => {
    expect(parseHubMessage({ type: "sgh:open", url: "https://github.com/pmotschmann/Evolve" })).toEqual({
      type: "sgh:open",
      url: "https://github.com/pmotschmann/Evolve",
    });
    expect(parseHubMessage({ type: "sgh:open", url: "http://loganengstrom.com" })).toEqual({ type: "sgh:open", url: "http://loganengstrom.com/" });
    for (const url of [
      "javascript:alert(1)",
      "data:text/html,<b>x</b>",
      "blob:https://x/1",
      "file:///etc/passwd",
      "mailto:a@b.c",
      "https://user:pass@evil.example/",
      "/relativa",
      "",
      `https://x.example/${"a".repeat(2100)}`,
      42,
      undefined,
    ]) {
      expect(parseHubMessage({ type: "sgh:open", url }), String(url).slice(0, 40)).toBeNull();
    }
  });

  it("descarta todo lo que no es un mensaje del hub", () => {
    for (const data of [null, undefined, "sgh:ready", 42, [], {}, { type: "otro" }, { type: "sgh:init" }]) {
      expect(parseHubMessage(data), JSON.stringify(data)).toBeNull();
    }
  });
});
