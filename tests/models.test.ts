import { describe, expect, it } from "vitest";
import { catalogQuery, MAX_PAGE, parseSearch, PER_PAGE, toModel, toResults, upstreamUrl } from "@/lib/models/polyfork";

const asset = {
  id: "pine-tree-3ea075",
  title: "Pine Tree",
  class: "prop",
  triangles: 412,
  free: true,
  page: "https://polyfork.dev/asset/pine-tree-3ea075",
  thumbnail: "https://polyfork.dev/files/pine-tree-3ea075/renders/hero.png",
  size_m: { x: 2.1, y: 5.4, z: 2.1 },
  has_rig: false,
  download: { glb: "https://polyfork.dev/cdn/pine-tree-3ea075.glb", mjs: "https://polyfork.dev/cdn/pine-tree-3ea075.mjs", auth: "none" },
};

describe("lo que llega del navegador", () => {
  it("limpia y acota la búsqueda", () => {
    const s = parseSearch(new URLSearchParams({ q: "  casa \n de   campo ", kind: "building", page: "3", lang: "es" }));
    expect(s).toEqual({ query: "casa de campo", kind: "building", page: 3, lang: "es" });
  });

  it("ignora un tipo que no existe, una página fuera de rango y un idioma raro", () => {
    expect(parseSearch(new URLSearchParams({ kind: "ultra" })).kind).toBeNull();
    expect(parseSearch(new URLSearchParams({ page: "999" })).page).toBe(MAX_PAGE);
    expect(parseSearch(new URLSearchParams({ page: "-4" })).page).toBe(1);
    expect(parseSearch(new URLSearchParams({ page: "abc" })).page).toBe(1);
    expect(parseSearch(new URLSearchParams({ lang: "fr" })).lang).toBe("es");
  });

  it("corta una búsqueda muy larga", () => {
    expect(parseSearch(new URLSearchParams({ q: "a".repeat(500) })).query.length).toBe(60);
  });
});

describe("la consulta a Polyfork", () => {
  it("traduce las palabras comunes en español, también en plural y con tilde", () => {
    expect(catalogQuery("árbol", "es")).toBe("tree");
    expect(catalogQuery("árboles", "es")).toBe("tree");
    expect(catalogQuery("Casas", "es")).toBe("house");
    expect(catalogQuery("torres", "es")).toBe("tower");
    expect(catalogQuery("flores", "es")).toBe("flower");
    expect(catalogQuery("casa de campo", "es")).toBe("house campo");
  });

  it("deja pasar lo que no conoce, y en inglés no toca nada", () => {
    expect(catalogQuery("dragon", "es")).toBe("dragon");
    expect(catalogQuery("pine tree", "es")).toBe("pine tree");
    expect(catalogQuery("mesa", "en")).toBe("mesa");
  });

  it("pide sólo modelos gratis, de a una página", () => {
    const url = new URL(upstreamUrl({ query: "caballero", kind: "character", page: 2, lang: "es" }));
    expect(url.origin + url.pathname).toBe("https://polyfork.dev/api/assets");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      q: "knight",
      class: "character",
      free: "1",
      per_page: String(PER_PAGE),
      page: "2",
    });
  });

  it("sin búsqueda no manda q", () => {
    const url = new URL(upstreamUrl({ query: "", kind: null, page: 1, lang: "en" }));
    expect(url.searchParams.has("q")).toBe(false);
    expect(url.searchParams.has("class")).toBe(false);
  });
});

describe("la respuesta de Polyfork", () => {
  it("se queda con lo que muestra la tarjeta", () => {
    expect(toModel(asset)).toEqual({
      id: "pine-tree-3ea075",
      title: "Pine Tree",
      kind: "prop",
      triangles: 412,
      page: "https://polyfork.dev/asset/pine-tree-3ea075",
      thumbnail: "https://polyfork.dev/files/pine-tree-3ea075/renders/hero.png",
      glb: "https://polyfork.dev/cdn/pine-tree-3ea075.glb",
      size: { x: 2.1, y: 5.4, z: 2.1 },
      rigged: false,
    });
  });

  it("descarta lo que no es gratis o no tiene un id válido", () => {
    expect(toModel({ ...asset, free: false })).toBeNull();
    expect(toModel({ ...asset, id: "../../etc" })).toBeNull();
    expect(toModel(null)).toBeNull();
    expect(toModel("x")).toBeNull();
  });

  it("no acepta links fuera de polyfork.dev", () => {
    const model = toModel({
      ...asset,
      page: "https://evil.example/asset",
      thumbnail: "javascript:alert(1)",
      download: { glb: "http://polyfork.dev/cdn/x.glb" },
    });
    expect(model?.page).toBe("https://polyfork.dev/asset/pine-tree-3ea075");
    expect(model?.thumbnail).toBeNull();
    expect(model?.glb).toBe("https://polyfork.dev/cdn/pine-tree-3ea075.glb");
  });

  it("tolera campos faltantes o con otro tipo", () => {
    const model = toModel({ id: "rock-1", free: true, triangles: "mil", size_m: { x: 1 } });
    expect(model).toMatchObject({ id: "rock-1", title: "rock-1", kind: "prop", triangles: null, size: null, thumbnail: null });
  });

  it("calcula si hay más páginas y nunca pasa del tope", () => {
    const search = { query: "árbol", kind: null, page: 1, lang: "es" as const };
    const first = toResults({ total: 101, assets: [asset, { ...asset, free: false }] }, search);
    expect(first).toMatchObject({ query: "tree", total: 101, page: 1, hasMore: true });
    expect(first.models).toHaveLength(1);
    expect(toResults({ total: 101, assets: [] }, { ...search, page: 5 }).hasMore).toBe(false);
    expect(toResults({ total: 5000, assets: [] }, { ...search, page: MAX_PAGE }).hasMore).toBe(false);
    expect(toResults("roto", search)).toMatchObject({ total: 0, hasMore: false, models: [] });
  });
});
