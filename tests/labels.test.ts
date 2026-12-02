import { describe, expect, it } from "vitest";
import { games } from "@/lib/games/catalog";
import { normalize, playableWithoutWallet } from "@/lib/games/labels";

const base = games[0];
const withWallet = (wallet: "required" | "optional" | "none") => ({
  ...base,
  stellar: { network: "testnet" as const, wallet, features: [] },
});

describe("helpers del catálogo", () => {
  it("normalize saca tildes, mayúsculas y espacios de los bordes", () => {
    expect(normalize("  Exploración ")).toBe("exploracion");
    expect(normalize("PÓKER")).toBe("poker");
    expect(normalize("Ñandú")).toBe("nandu");
  });

  it("sólo los que exigen wallet quedan fuera de 'se juega sin wallet'", () => {
    expect(playableWithoutWallet(withWallet("required"))).toBe(false);
    expect(playableWithoutWallet(withWallet("optional"))).toBe(true);
    expect(playableWithoutWallet(withWallet("none"))).toBe(true);
    expect(playableWithoutWallet({ ...base, stellar: undefined })).toBe(true);
  });
});
