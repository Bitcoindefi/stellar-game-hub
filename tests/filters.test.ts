import { describe, expect, it } from "vitest";
import { NO_FILTERS, parseFilters, serializeFilters } from "@/lib/games/filters";

const parse = (qs: string) => parseFilters(new URLSearchParams(qs));

describe("filtros de /explorar", () => {
  it("sin parámetros no filtra nada", () => {
    expect(parse("")).toEqual(NO_FILTERS);
    expect(serializeFilters(parse(""))).toBe("");
  });

  it("lee texto, género y 'sin wallet'", () => {
    expect(parse("q=poker&genero=Cartas&sin-wallet=1")).toEqual({ query: "poker", genre: "Cartas", noWallet: true });
  });

  it("ignora un género que no está en el catálogo", () => {
    expect(parse("genero=NoExiste").genre).toBeNull();
    expect(parse("genero=<script>").genre).toBeNull();
  });

  it("'sin-wallet' sólo vale con 1", () => {
    expect(parse("sin-wallet=true").noWallet).toBe(false);
  });

  it("serializa sin vacíos, recortando el texto, y vuelve a leer lo mismo", () => {
    const filters = { query: "  póker ", genre: "Cartas", noWallet: true };
    const qs = serializeFilters(filters);
    expect(qs).toBe("q=p%C3%B3ker&genero=Cartas&sin-wallet=1");
    expect(parse(qs)).toEqual({ ...filters, query: "póker" });
  });

  it("combinar filtros no pierde ninguno", () => {
    const qs = serializeFilters({ query: "", genre: "Arcade", noWallet: true });
    expect(qs).toBe("genero=Arcade&sin-wallet=1");
    expect(parse(qs)).toEqual({ query: "", genre: "Arcade", noWallet: true });
  });
});
