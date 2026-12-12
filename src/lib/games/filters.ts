import { allGenres } from "./catalog";
import type { GameManifest } from "./types";

/** De dónde es un juego, para filtrar: del lado de Stellar o de otra cadena. */
export type Ecosystem = "stellar" | "otros";

/** Filtros del catálogo, tal como viajan en la URL de /explorar. */
export type Filters = { query: string; genre: string | null; noWallet: boolean; ecosystem: Ecosystem | null };

export const NO_FILTERS: Filters = { query: "", genre: null, noWallet: false, ecosystem: null };

/** Lee los filtros de la URL. Un género o un ecosistema que no existe se ignora. */
export function parseFilters(params: URLSearchParams): Filters {
  const genre = params.get("genero");
  const ecosystem = params.get("ecosistema");
  return {
    query: params.get("q") ?? "",
    genre: genre && allGenres.includes(genre) ? genre : null,
    noWallet: params.get("sin-wallet") === "1",
    ecosystem: ecosystem === "stellar" || ecosystem === "otros" ? ecosystem : null,
  };
}

/** Los filtros como query string, siempre en el mismo orden y sin vacíos. */
export function serializeFilters({ query, genre, noWallet, ecosystem }: Filters) {
  const out = new URLSearchParams();
  if (query.trim()) out.set("q", query.trim());
  if (genre) out.set("genero", genre);
  if (noWallet) out.set("sin-wallet", "1");
  if (ecosystem) out.set("ecosistema", ecosystem);
  return out.toString();
}

/** true si el juego es del ecosistema pedido. */
export function inEcosystem(game: GameManifest, ecosystem: Ecosystem) {
  return ecosystem === "otros" ? Boolean(game.web3) : !game.web3;
}
