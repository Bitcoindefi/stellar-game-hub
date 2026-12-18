import { describe, expect, it } from "vitest";
import { generalGames, stellarWeb3Games, web3Genres } from "@/lib/games/catalog";
import {
  applyGeneralFilters,
  applyWeb3Filters,
  isFiltering,
  NO_GENERAL_FILTERS,
  NO_WEB3_FILTERS,
  parseGeneralFilters,
  parseWeb3Filters,
  serializeGeneralFilters,
  serializeWeb3Filters,
} from "@/lib/games/filters";

const GENRES = ["Cartas", "Arcade"];
const CHAINS = ["Stellar", "Ronin"];
const general = (qs: string) => parseGeneralFilters(new URLSearchParams(qs), GENRES);
const web3 = (qs: string) => parseWeb3Filters(new URLSearchParams(qs), GENRES, CHAINS);

describe("filtros de /explorar (Juegos)", () => {
  it("sin parámetros no filtra nada", () => {
    expect(general("")).toEqual(NO_GENERAL_FILTERS);
    expect(serializeGeneralFilters(general(""))).toBe("");
    expect(isFiltering(general(""))).toBe(false);
  });

  it("lee texto, género y 'con ranking'", () => {
    expect(general("q=poker&genero=Cartas&ranking=1")).toEqual({ query: "poker", genre: "Cartas", ranked: true });
  });

  it("no tiene filtros de cadena", () => {
    expect(general("sin-wallet=1&cadena=Stellar&solo-testnet=1")).toEqual(NO_GENERAL_FILTERS);
  });

  it("ignora un género que no está en el catálogo", () => {
    expect(general("genero=NoExiste").genre).toBeNull();
    expect(general("genero=<script>").genre).toBeNull();
  });

  it("'ranking' sólo vale con 1", () => {
    expect(general("ranking=true").ranked).toBe(false);
  });

  it("serializa sin vacíos, recortando el texto, y vuelve a leer lo mismo", () => {
    const filters = { query: "  póker ", genre: "Cartas", ranked: true };
    const qs = serializeGeneralFilters(filters);
    expect(qs).toBe("q=p%C3%B3ker&genero=Cartas&ranking=1");
    expect(general(qs)).toEqual({ ...filters, query: "póker" });
  });

  it("'con ranking' deja sólo los que reportan puntajes", () => {
    const out = applyGeneralFilters(generalGames, { ...NO_GENERAL_FILTERS, ranked: true });
    expect(out.length).toBeGreaterThan(0);
    expect(out.every((g) => g.sdk)).toBe(true);
  });
});

describe("filtros de /web3", () => {
  it("sin parámetros no filtra nada", () => {
    expect(web3("")).toEqual(NO_WEB3_FILTERS);
    expect(serializeWeb3Filters(web3(""))).toBe("");
  });

  it("lee los seis filtros y los vuelve a escribir en el mismo orden", () => {
    const qs = "q=zk&genero=Arcade&cadena=Stellar&sin-wallet=1&solo-testnet=1&sin-gasto=1";
    const filters = web3(qs);
    expect(filters).toEqual({ query: "zk", genre: "Arcade", chain: "Stellar", noWallet: true, testnetOnly: true, noSpend: true });
    expect(serializeWeb3Filters(filters)).toBe(qs);
    expect(isFiltering(filters)).toBe(true);
  });

  it("ignora una cadena o un género que no existen, y banderas que no son 1", () => {
    const f = web3("cadena=Inventada&genero=Nada&sin-wallet=si&solo-testnet=0");
    expect(f).toEqual(NO_WEB3_FILTERS);
  });

  it("cada filtro deja lo que dice", () => {
    const parse = (qs: string) => parseWeb3Filters(new URLSearchParams(qs), web3Genres, ["Stellar"]);
    const noWallet = applyWeb3Filters(stellarWeb3Games, parse("sin-wallet=1"));
    expect(noWallet.length).toBeGreaterThan(0);
    expect(noWallet.every((g) => g.chain!.wallet !== "required")).toBe(true);

    const testnet = applyWeb3Filters(stellarWeb3Games, parse("solo-testnet=1"));
    expect(testnet.every((g) => g.chain!.network === "testnet")).toBe(true);
    expect(testnet.length).toBeLessThan(stellarWeb3Games.length);

    const noSpend = applyWeb3Filters(stellarWeb3Games, parse("sin-gasto=1"));
    expect(noSpend.every((g) => g.chain!.spend !== "required")).toBe(true);

    expect(applyWeb3Filters(stellarWeb3Games, parse("cadena=Stellar"))).toHaveLength(stellarWeb3Games.length);
  });

  it("combinar filtros no pierde ninguno", () => {
    const qs = serializeWeb3Filters({ ...NO_WEB3_FILTERS, genre: "Arcade", noSpend: true });
    expect(qs).toBe("genero=Arcade&sin-gasto=1");
    expect(web3(qs)).toEqual({ ...NO_WEB3_FILTERS, genre: "Arcade", noSpend: true });
  });
});
