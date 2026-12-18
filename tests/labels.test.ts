import { describe, expect, it } from "vitest";
import { games, getGame } from "@/lib/games/catalog";
import {
  defaultTradable,
  disclosure,
  isOtherChain,
  isStellarWeb3,
  needsAgeGate,
  normalize,
  realMoneyNotice,
  playableWithoutSpending,
  playableWithoutWallet,
  requiresSourceOffer,
  section,
  sourceOfferMissing,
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

  it("los premios al azar pagados con dinero real no piden 18+: sólo llevan el aviso", () => {
    // Decisión del dueño, 2026-12-18.
    const random: GameManifest = { ...withChain({}), realMoney: { purchases: true, randomRewards: true } };
    const plain: GameManifest = { ...withChain({}), realMoney: { purchases: true, randomRewards: false } };
    expect(needsAgeGate(random)).toBe(false);
    expect(needsAgeGate(plain)).toBe(false);
    expect(needsAgeGate({ ...random, chain: undefined })).toBe(false);
    expect(realMoneyNotice(random)).toEqual({ randomRewards: true });
    expect(realMoneyNotice(plain)).toEqual({ randomRewards: false });
    expect(realMoneyNotice(withChain({}))).toBeNull();
    expect(realMoneyNotice(base)).toBeNull();
    // El aviso no apaga el 18+ que viene de la cadena.
    expect(needsAgeGate({ ...random, chain: { ...chain, network: "mainnet", tradable: true } })).toBe(true);
  });

  it("fuera de testnet, un NFT o un token cuenta como negociable si la ficha no dice otra cosa", () => {
    expect(defaultTradable("testnet", ["token", "nft"])).toBe(false);
    expect(defaultTradable("sin confirmar", ["token"])).toBe(true);
    expect(defaultTradable("mainnet", ["nft"])).toBe(true);
    expect(defaultTradable("mainnet", ["prueba-zk", "estado-onchain", "pagos-cripto"])).toBe(false);
  });

  it("los juegos propios quedan donde dice la revisión de su código", () => {
    expect(section(getGame("runa")!)).toBe("web3");
    expect(section(getGame("katsociety")!)).toBe("web3");
    expect(section(getGame("human-vs-bots")!)).toBe("juegos");
    expect(section(getGame("space-tokens")!)).toBe("juegos");
  });
});

describe("builds alojados en el hub", () => {
  it("GPL, AGPL, LGPL y MPL piden el código exacto, escritas de cualquier forma", () => {
    for (const license of ["GPL-3.0-or-later", "AGPL-3.0", "gpl-2.0", "GPLv3", "GPL-2.0+", "GPLv2+", "LGPL-2.1", "LGPLv3", "MPL-2.0", "GPL"]) {
      expect(requiresSourceOffer(license), license).toBe(true);
    }
  });

  it("MIT, Apache, BSD, Zlib y las de arte no lo piden", () => {
    for (const license of ["MIT", "Apache-2.0", "BSD-3-Clause", "Zlib", "CC-BY-SA-4.0", "EUPL-1.2", "Sin licencia publicada"]) {
      expect(requiresSourceOffer(license), license).toBe(false);
    }
  });

  it("marca el build GPL o MPL sin link al código", () => {
    const info = {
      holder: "X",
      upstreamUrl: "https://example.com",
      codeLicense: "GPL-3.0",
      licenseTextUrl: "https://example.com/COPYING",
      assetsLicense: "CC-BY-SA-4.0",
    };
    expect(sourceOfferMissing(info)).toBe(true);
    expect(sourceOfferMissing({ ...info, codeLicense: "MPL-2.0" })).toBe(true);
    expect(sourceOfferMissing({ ...info, sourceUrl: "  " })).toBe(true);
    expect(sourceOfferMissing({ ...info, sourceUrl: "https://example.com/src" })).toBe(false);
    expect(sourceOfferMissing({ ...info, codeLicense: "MIT" })).toBe(false);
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

  it("en una red sin confirmar no afirma si los activos se venden", () => {
    const assets = disclosure(withChain({ network: "sin confirmar", assets: ["token"], tradable: true })).find((d) => d.kind === "assets");
    expect(assets).toEqual({ kind: "assets", nft: false, token: true, tradable: null });
  });

  it("dice si cobra en cripto y si escribe en la cadena", () => {
    const kinds = (g: GameManifest) => disclosure(g).map((d) => d.kind);
    expect(kinds(withChain({ assets: ["pagos-cripto"] }))).toContain("cryptoPayments");
    expect(kinds(withChain({ assets: ["prueba-zk"] }))).toContain("onchainRecords");
    expect(kinds(withChain({ assets: ["estado-onchain"] }))).toContain("onchainRecords");
    expect(kinds(withChain({ assets: ["nft"] }))).not.toContain("cryptoPayments");
    expect(kinds(withChain({ assets: ["nft"] }))).not.toContain("onchainRecords");
  });

  it("las compras con dinero real van en el aviso de arriba, no en el recuadro, y no suman 18+", () => {
    const kinds = disclosure({ ...withChain({}), realMoney: { purchases: true, randomRewards: true } }).map((d) => d.kind as string);
    expect(kinds).not.toContain("realMoney");
    expect(kinds).not.toContain("age");
  });
});
