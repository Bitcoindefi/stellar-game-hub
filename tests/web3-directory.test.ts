import { describe, expect, it } from "vitest";
import { games, otherChainGames } from "@/lib/games/catalog";
import { directory, directoryChains } from "@/lib/web3-directory";
import {
  SOURCES,
  cleanName,
  cleanUrl,
  fromBase,
  fromCartridge,
  fromDefiLlama,
  fromMonad,
  hostOf,
  mergeDirectory,
} from "@/lib/web3-directory/parse";

describe("limpieza de lo que traen las fuentes", () => {
  it("una URL sólo sirve si es https y no trae credenciales", () => {
    expect(cleanUrl("https://www.ejemplo.xyz/")).toBe("https://www.ejemplo.xyz");
    expect(cleanUrl("http://ejemplo.xyz/juego")).toBe("https://ejemplo.xyz/juego");
    expect(cleanUrl("https://ejemplo.xyz/?utm_source=x&ref=y&modo=1#arriba")).toBe("https://ejemplo.xyz/?modo=1");
    expect(cleanUrl("javascript:alert(1)")).toBeNull();
    expect(cleanUrl("https://user:pass@ejemplo.xyz")).toBeNull();
    expect(cleanUrl("https://localhost")).toBeNull();
    expect(cleanUrl("no es una url")).toBeNull();
    expect(cleanUrl(undefined)).toBeNull();
  });

  it("un nombre queda en una línea, corto y sin caracteres de control", () => {
    expect(cleanName("  Mi\n\tJuego\u0000  ")).toBe("Mi Juego");
    expect(cleanName("x".repeat(200))).toHaveLength(60);
    expect(cleanName("   ")).toBeNull();
    expect(cleanName({})).toBeNull();
  });
});

describe("lectura de cada fuente", () => {
  it("Base: sólo la subcategoría gaming", () => {
    const list = fromBase([
      { name: "Juego", url: "https://juego.xyz/", category: "consumer", subcategory: "gaming" },
      { name: "Dex", url: "https://dex.xyz", category: "defi", subcategory: "dex" },
      { name: "Sin url", subcategory: "gaming" },
    ]);
    expect(list).toEqual([{ name: "Juego", url: "https://juego.xyz", chain: "Base", source: "base" }]);
  });

  it("Monad: los que tienen una categoría Gaming y están vivos", () => {
    const list = fromMonad({
      a: { name: "A", live: true, categories: ["Gaming::Games"], links: { project: "https://a.xyz" } },
      b: { name: "B", live: true, categories: ["DeFi::DEX"], links: { project: "https://b.xyz" } },
      c: { name: "C", live: false, categories: ["Gaming::Games"], links: { project: "https://c.xyz" } },
      d: { name: "D", categories: ["Gaming::Other"], links: {} },
    });
    expect(list.map((g) => g.name)).toEqual(["A"]);
  });

  it("Cartridge: mainnet de Starknet, con un dominio de verdad", () => {
    const list = fromCartridge([
      { id: "uno", config: { origin: ["*.uno.gg", "uno.gg"], chains: { SN_MAIN: {} }, theme: { name: "Uno" } } },
      { id: "testnet", config: { origin: "test.gg", chains: { SN_SEPOLIA: {} }, theme: { name: "Test" } } },
      { id: "movil", config: { origin: ["com.movil.app"], chains: { SN_MAIN: {} }, theme: { name: "Móvil" } } },
      { id: "cartridge", config: { origin: "cartridge.gg", chains: { SN_MAIN: {} }, theme: { name: "Cartridge" } } },
      { id: "roto", config: "x" },
    ]);
    expect(list).toEqual([{ name: "Uno", url: "https://uno.gg", chain: "Starknet", source: "cartridge" }]);
  });

  it("DefiLlama: categoría Gaming, con la cadena principal", () => {
    const list = fromDefiLlama([
      { name: "G1", url: "https://g1.xyz", category: "Gaming", chain: "Ronin", chains: ["Ronin"] },
      { name: "G2", url: "https://g2.xyz", category: "Gaming", chain: "Multi-Chain", chains: ["Binance", "Polygon"] },
      { name: "Dex", url: "https://dex.xyz", category: "Dexs", chain: "Ronin" },
    ]);
    expect(list.map((g) => [g.name, g.chain])).toEqual([["G1", "Ronin"], ["G2", "BNB Chain"]]);
  });

  it("una respuesta con otra forma no rompe nada", () => {
    for (const read of [fromBase, fromMonad, fromDefiLlama]) {
      expect(read(null)).toEqual([]);
      expect(read("<html>")).toEqual([]);
      expect(read([1, null, "x", {}])).toEqual([]);
    }
  });
});

describe("unión de las fuentes", () => {
  const g = (name: string, url: string, chain = "Base") => ({ name, url, chain, source: "base" as const });

  it("un sitio aparece una sola vez, Stellar queda afuera y sale ordenado", () => {
    const merged = mergeDirectory(
      [
        [g("Zeta", "https://zeta.xyz"), g("Alfa", "https://www.alfa.xyz")],
        [g("Alfa otra vez", "https://alfa.xyz/play"), g("De Stellar", "https://s.xyz", "Stellar"), g("Beta", "https://beta.xyz", "Arbitrum")],
      ],
      ["www.zeta.xyz"],
    );
    expect(merged.map((x) => x.name)).toEqual(["Beta", "Alfa"]);
  });

  it("el mismo juego con dos dominios cuenta una vez", () => {
    const merged = mergeDirectory([[g("Nums", "https://nums.gg"), g("Nums", "https://mobile.nums.gg")]]);
    expect(merged).toHaveLength(1);
  });
});

describe("directorio generado", () => {
  const sourceIds = new Set(SOURCES.map((s) => s.id));

  it("cada fila es un link https con nombre, cadena y una fuente conocida", () => {
    for (const game of directory.games) {
      expect(cleanUrl(game.url), game.url).toBe(game.url);
      expect(cleanName(game.name), game.url).toBe(game.name);
      expect(game.chain.trim(), game.url).not.toBe("");
      expect(sourceIds.has(game.source), game.url).toBe(true);
    }
  });

  it("no trae nada de Stellar ni repite lo que ya está en el catálogo", () => {
    const inCatalog = new Set(games.flatMap((x) => [x.entry, x.websiteUrl]).filter((u): u is string => /^https:/.test(u ?? "")).map(hostOf));
    for (const game of directory.games) {
      expect(game.chain, game.url).not.toMatch(/^stellar$/i);
      expect(inCatalog.has(hostOf(game.url)), game.url).toBe(false);
    }
  });

  it("no repite sitios", () => {
    const hosts = directory.games.map((x) => hostOf(x.url));
    expect(new Set(hosts).size).toBe(hosts.length);
  });

  it("las cadenas suman el total", () => {
    expect(directoryChains.reduce((n, c) => n + c.count, 0)).toBe(directory.games.length);
  });

  it("los elegidos a mano siguen siendo de otras cadenas", () => {
    expect(otherChainGames.length).toBeGreaterThan(0);
    for (const x of otherChainGames) expect(x.chain!.name, x.id).not.toBe("Stellar");
  });
});
