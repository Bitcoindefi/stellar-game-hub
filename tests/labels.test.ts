import { describe, expect, it } from "vitest";
import { games, getGame } from "@/lib/games/catalog";
import {
  disclosure,
  isCopyleft,
  isOtherChain,
  isStellarWeb3,
  needsAgeGate,
  normalize,
  playableWithoutSpending,
  playableWithoutWallet,
  portSourceMissing,
  section,
} from "@/lib/games/labels";
import type { ChainInfo, GameManifest } from "@/lib/games/types";

const base: GameManifest = { ...games[0], chain: undefined };
const chain: ChainInfo = {
  name: "Stellar",
  network: "testnet",
  wallet: "optional",
  spend: "none",
  assets: [],
  tradable: false,
  features: [],
};
const withChain = (changes: Partial<ChainInfo>): GameManifest => ({ ...base, chain: { ...chain, ...changes } });

describe("helpers del catálogo", () => {
  it("normalize saca tildes, mayúsculas y espacios de los bordes", () => {
    expect(normalize("  Exploración ")).toBe("exploracion");
    expect(normalize("PÓKER")).toBe("poker");
    expect(normalize("Ñandú")).toBe("nandu");
  });

  it("sólo los que exigen wallet quedan fuera de 'se juega sin wallet'", () => {
    expect(playableWithoutWallet(withChain({ wallet: "required" }))).toBe(false);
    expect(playableWithoutWallet(withChain({ wallet: "optional" }))).toBe(true);
    expect(playableWithoutWallet(withChain({ wallet: "none" }))).toBe(true);
    expect(playableWithoutWallet(base)).toBe(true);
  });

  it("'sin gastar cripto' deja afuera sólo a los que cobran para jugar", () => {
    expect(playableWithoutSpending(withChain({ spend: "required" }))).toBe(false);
    expect(playableWithoutSpending(withChain({ spend: "optional" }))).toBe(true);
    expect(playableWithoutSpending(base)).toBe(true);
  });
});

describe("secciones", () => {
  it("un juego es Web3 sólo si tiene cadena", () => {
    expect(section(base)).toBe("juegos");
    expect(section({ ...base, sdk: true })).toBe("juegos");
    expect(section(withChain({}))).toBe("web3");
  });

  it("distingue Stellar de otras cadenas", () => {
    expect(isStellarWeb3(withChain({}))).toBe(true);
    expect(isOtherChain(withChain({}))).toBe(false);
    expect(isStellarWeb3(withChain({ name: "Ronin" }))).toBe(false);
    expect(isOtherChain(withChain({ name: "Ronin" }))).toBe(true);
    expect(isStellarWeb3(base) || isOtherChain(base)).toBe(false);
  });

  it("18+ fuera de testnet, y sólo con activos negociables o gasto", () => {
    expect(needsAgeGate(base)).toBe(false);
    expect(needsAgeGate(withChain({ network: "testnet", tradable: true, spend: "required" }))).toBe(false);
    // Una red sin confirmar cuenta como mainnet.
    expect(needsAgeGate(withChain({ network: "sin confirmar", tradable: true }))).toBe(true);
    expect(needsAgeGate(withChain({ network: "sin confirmar" }))).toBe(false);
    expect(needsAgeGate(withChain({ network: "mainnet" }))).toBe(false);
    expect(needsAgeGate(withChain({ network: "mainnet", tradable: true }))).toBe(true);
    expect(needsAgeGate(withChain({ network: "mainnet", spend: "optional" }))).toBe(true);
  });

  it("los juegos propios quedan donde dice la revisión de su código", () => {
    expect(section(getGame("runa")!)).toBe("web3");
    expect(section(getGame("katsociety")!)).toBe("web3");
    expect(section(getGame("human-vs-bots")!)).toBe("juegos");
    expect(section(getGame("space-tokens")!)).toBe("juegos");
  });
});

describe("ports", () => {
  it("GPL y AGPL piden el código exacto; LGPL, MIT y MPL no", () => {
    expect(isCopyleft("GPL-3.0-or-later")).toBe(true);
    expect(isCopyleft("AGPL-3.0")).toBe(true);
    expect(isCopyleft("gpl-2.0")).toBe(true);
    expect(isCopyleft("LGPL-2.1")).toBe(false);
    expect(isCopyleft("MPL-2.0")).toBe(false);
    expect(isCopyleft("MIT")).toBe(false);
  });

  it("marca el port GPL sin link al código", () => {
    const port = { upstreamUrl: "https://example.com", codeLicense: "GPL-3.0", assetsLicense: "CC-BY-SA-4.0" };
    expect(portSourceMissing(port)).toBe(true);
    expect(portSourceMissing({ ...port, sourceUrl: "  " })).toBe(true);
    expect(portSourceMissing({ ...port, sourceUrl: "https://example.com/src" })).toBe(false);
    expect(portSourceMissing({ ...port, codeLicense: "MIT" })).toBe(false);
  });
});

describe("recuadro 'Antes de jugar'", () => {
  it("un juego sin cadena no tiene recuadro", () => {
    expect(disclosure(base)).toEqual([]);
  });

  it("siempre dice cadena, red, wallet, gasto, activos, que no se revierte y que no hay promesas", () => {
    const kinds = disclosure(withChain({})).map((d) => d.kind);
    expect(kinds).toEqual(["chain", "network", "wallet", "spend", "assets", "irreversible", "noEarnings"]);
  });

  it("suma regiones y edad cuando corresponde", () => {
    const kinds = disclosure(withChain({ network: "mainnet", tradable: true, blockedRegions: ["KR"] })).map((d) => d.kind);
    expect(kinds.slice(-2)).toEqual(["regions", "age"]);
  });

  it("los activos dicen si hay NFTs, tokens y si se negocian", () => {
    const assets = disclosure(withChain({ assets: ["nft", "prueba-zk"], tradable: true })).find((d) => d.kind === "assets");
    expect(assets).toEqual({ kind: "assets", nft: true, token: false, tradable: true });
  });
});
