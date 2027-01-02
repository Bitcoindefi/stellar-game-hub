import { describe, expect, it } from "vitest";
import { getGame } from "@/lib/games/catalog";
import type { GameManifest } from "@/lib/games/types";
import { acknowledge, gateStatus, parseAcks } from "@/lib/games/web3-gate";

const general = getGame("space-tokens")!;
const testnet = getGame("runa")!;
const adultOnly = getGame("cyberbrawl")!;

describe("aviso antes de un juego Web3", () => {
  it("los juegos de 'Juegos' se abren directo", () => {
    expect(gateStatus(general, {})).toBe("open");
  });

  it("un Web3 de testnet muestra el aviso una vez", () => {
    expect(gateStatus(testnet, {})).toBe("notice");
    const acks = acknowledge({}, testnet, false);
    expect(acks).toEqual({ runa: "visto" });
    expect(gateStatus(testnet, acks)).toBe("open");
  });

  it("uno que pide 18+ no se abre sin confirmarlo", () => {
    expect(gateStatus(adultOnly, {})).toBe("age");
    expect(acknowledge({}, adultOnly, false)).toEqual({});
    expect(gateStatus(adultOnly, { cyberbrawl: "visto" })).toBe("age");
    expect(gateStatus(adultOnly, acknowledge({}, adultOnly, true))).toBe("open");
  });

  it("si un juego ya visto pasa a mainnet con gasto, el aviso vuelve", () => {
    const moved: GameManifest = { ...testnet, chain: { ...testnet.chain!, network: "mainnet" } };
    expect(gateStatus(moved, { runa: "visto" })).toBe("age");
  });

  it("lo guardado se lee con cuidado", () => {
    expect(parseAcks(null)).toEqual({});
    expect(parseAcks("")).toEqual({});
    expect(parseAcks("no es json")).toEqual({});
    expect(parseAcks("[1,2]")).toEqual({});
    expect(parseAcks('{"runa":"visto","kalien":"18","otro":true,"x":"sí"}')).toEqual({ runa: "visto", kalien: "18" });
  });

  it("Katsociety cobra en la red real: pide 18+ también a quien ya había visto el aviso de testnet", () => {
    const kat = getGame("katsociety")!;
    expect(gateStatus(kat, {})).toBe("age");
    expect(gateStatus(kat, { katsociety: "visto" })).toBe("age");
    expect(acknowledge({}, kat, false)).toEqual({});
    expect(gateStatus(kat, acknowledge({}, kat, true))).toBe("open");
  });

  it("Kale Grab Rush, con la red sin confirmar, sigue pidiendo 18+", () => {
    const kale = getGame("kale-grab-rush")!;
    expect(gateStatus(kale, {})).toBe("age");
    expect(gateStatus(kale, { "kale-grab-rush": "visto" })).toBe("age");
  });

  it("confirmar un juego no borra los demás", () => {
    const acks = acknowledge({ kalien: "18" }, testnet, false);
    expect(acks).toEqual({ kalien: "18", runa: "visto" });
  });
});
