import { allGenres } from "./catalog";

/** Filtros del catálogo, tal como viajan en la URL de /explorar. */
export type Filters = { query: string; genre: string | null; noWallet: boolean };

export const NO_FILTERS: Filters = { query: "", genre: null, noWallet: false };

/** Lee los filtros de la URL. Un género que no existe se ignora. */
export function parseFilters(params: URLSearchParams): Filters {
  const genre = params.get("genero");
  return {
    query: params.get("q") ?? "",
    genre: genre && allGenres.includes(genre) ? genre : null,
    noWallet: params.get("sin-wallet") === "1",
  };
}

/** Los filtros como query string, siempre en el mismo orden y sin vacíos. */
export function serializeFilters({ query, genre, noWallet }: Filters) {
  const out = new URLSearchParams();
  if (query.trim()) out.set("q", query.trim());
  if (genre) out.set("genero", genre);
  if (noWallet) out.set("sin-wallet", "1");
  return out.toString();
}
