import { describe, expect, it } from "vitest";
import { games } from "@/lib/games/catalog";
import { inEcosystem, NO_FILTERS, parseFilters, serializeFilters } from "@/lib/games/filters";

const parse = (qs: string) => parseFilters(new URLSearchParams(qs));

describe("filtros de /explorar", () => {
  it("sin parámetros no filtra nada", () => {
    expect(parse("")).toEqual(NO_FILTERS);
    expect(serializeFilters(parse(""))).toBe("");
  });

  it("lee texto, género y 'sin wallet'", () => {
    expect(parse("q=poker&genero=Cartas&sin-wallet=1&ecosistema=otros")).toEqual({
      query: "poker",
      genre: "Cartas",
      noWallet: true,
      ecosystem: "otros",
    });
  });

  it("ignora un género que no está en el catálogo", () => {
    expect(parse("genero=NoExiste").genre).toBeNull();
    expect(parse("genero=<script>").genre).toBeNull();
  });

  it("'sin-wallet' sólo vale con 1", () => {
    expect(parse("sin-wallet=true").noWallet).toBe(false);
  });

  it("serializa sin vacíos, recortando el texto, y vuelve a leer lo mismo", () => {
    const filters = { query: "  póker ", genre: "Cartas", noWallet: true, ecosystem: null };
    const qs = serializeFilters(filters);
    expect(qs).toBe("q=p%C3%B3ker&genero=Cartas&sin-wallet=1");
    expect(parse(qs)).toEqual({ ...filters, query: "póker" });
  });

  it("combinar filtros no pierde ninguno", () => {
    const qs = serializeFilters({ query: "", genre: "Arcade", noWallet: true, ecosystem: "stellar" });
    expect(qs).toBe("genero=Arcade&sin-wallet=1&ecosistema=stellar");
    expect(parse(qs)).toEqual({ query: "", genre: "Arcade", noWallet: true, ecosystem: "stellar" });
  });

  it("ignora un ecosistema que no existe", () => {
    expect(parse("ecosistema=ethereum").ecosystem).toBeNull();
    expect(parse("ecosistema=").ecosystem).toBeNull();
  });

  it("cada juego cae en un solo ecosistema", () => {
    for (const g of games) expect(inEcosystem(g, "stellar"), g.id).toBe(!inEcosystem(g, "otros"));
    expect(games.filter((g) => inEcosystem(g, "otros")).length).toBeGreaterThan(0);
  });
});
