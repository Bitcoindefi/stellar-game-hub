import { describe, expect, it } from "vitest";
import { games } from "@/lib/games/catalog";
import { networkLabel, normalize, playableWithoutWallet, walletLabel } from "@/lib/games/labels";

const base = games[0];
const withWallet = (wallet: "required" | "optional" | "none") => ({
  ...base,
  stellar: { network: "testnet" as const, wallet, features: [] },
});

describe("etiquetas", () => {
  it("normalize saca tildes, mayúsculas y espacios de los bordes", () => {
    expect(normalize("  Exploración ")).toBe("exploracion");
    expect(normalize("PÓKER")).toBe("poker");
    expect(normalize("Ñandú")).toBe("nandu");
  });

  it("dice qué pide el juego con la wallet", () => {
    expect(walletLabel(withWallet("required"))).toBe("Pide wallet");
    expect(walletLabel(withWallet("optional"))).toBe("Wallet opcional");
    expect(walletLabel(withWallet("none"))).toBe("Sin wallet");
    expect(walletLabel({ ...base, stellar: undefined })).toBeNull();
  });

  it("sólo los que exigen wallet quedan fuera de 'se juega sin wallet'", () => {
    expect(playableWithoutWallet(withWallet("required"))).toBe(false);
    expect(playableWithoutWallet(withWallet("optional"))).toBe(true);
    expect(playableWithoutWallet(withWallet("none"))).toBe(true);
    expect(playableWithoutWallet({ ...base, stellar: undefined })).toBe(true);
  });

  it("nombra la red, y null si el juego no usa Stellar", () => {
    expect(networkLabel(withWallet("none"))).toBe("Testnet");
    expect(networkLabel({ ...base, stellar: undefined })).toBeNull();
  });
});
