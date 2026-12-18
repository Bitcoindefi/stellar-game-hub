import type { Locale } from "@/lib/i18n/config";
import { allGenres, chainsOf, searchGames, stellarWeb3Games, web3Genres } from "./catalog";
import { playableWithoutSpending, playableWithoutWallet } from "./labels";
import type { GameManifest } from "./types";

/**
 * Filtros de los catálogos, tal como viajan en la URL. Cada sección tiene los
 * suyos: en "Juegos" nada pide wallet, así que no hay filtros de cadena.
 *
 *  - Juegos (/explorar): `q`, `genero`, `ranking=1`.
 *  - Web3 (/web3): `q`, `genero`, `cadena`, `sin-wallet=1`, `solo-testnet=1`,
 *    `sin-gasto=1`.
 */
export type GeneralFilters = { query: string; genre: string | null; ranked: boolean };

export type Web3Filters = {
  query: string;
  genre: string | null;
  chain: string | null;
  noWallet: boolean;
  testnetOnly: boolean;
  noSpend: boolean;
};

export const NO_GENERAL_FILTERS: GeneralFilters = { query: "", genre: null, ranked: false };

export const NO_WEB3_FILTERS: Web3Filters = {
  query: "",
  genre: null,
  chain: null,
  noWallet: false,
  testnetOnly: false,
  noSpend: false,
};

const flag = (params: URLSearchParams, name: string) => params.get(name) === "1";
/** Un valor que no está en la lista se ignora. */
const oneOf = (value: string | null, allowed: readonly string[]) => (value && allowed.includes(value) ? value : null);

/** Lee los filtros de /explorar. Un género que no existe se ignora. */
export function parseGeneralFilters(params: URLSearchParams, genres: readonly string[] = allGenres): GeneralFilters {
  return {
    query: params.get("q") ?? "",
    genre: oneOf(params.get("genero"), genres),
    ranked: flag(params, "ranking"),
  };
}

/** Los filtros como query string, siempre en el mismo orden y sin vacíos. */
export function serializeGeneralFilters({ query, genre, ranked }: GeneralFilters) {
  const out = new URLSearchParams();
  if (query.trim()) out.set("q", query.trim());
  if (genre) out.set("genero", genre);
  if (ranked) out.set("ranking", "1");
  return out.toString();
}

/** Lee los filtros de /web3. Un género o una cadena que no existen se ignoran. */
export function parseWeb3Filters(
  params: URLSearchParams,
  genres: readonly string[] = web3Genres,
  chains: readonly string[] = chainsOf(stellarWeb3Games),
): Web3Filters {
  return {
    query: params.get("q") ?? "",
    genre: oneOf(params.get("genero"), genres),
    chain: oneOf(params.get("cadena"), chains),
    noWallet: flag(params, "sin-wallet"),
    testnetOnly: flag(params, "solo-testnet"),
    noSpend: flag(params, "sin-gasto"),
  };
}

export function serializeWeb3Filters({ query, genre, chain, noWallet, testnetOnly, noSpend }: Web3Filters) {
  const out = new URLSearchParams();
  if (query.trim()) out.set("q", query.trim());
  if (genre) out.set("genero", genre);
  if (chain) out.set("cadena", chain);
  if (noWallet) out.set("sin-wallet", "1");
  if (testnetOnly) out.set("solo-testnet", "1");
  if (noSpend) out.set("sin-gasto", "1");
  return out.toString();
}

export function applyGeneralFilters(list: GameManifest[], f: GeneralFilters, lang: Locale = "es") {
  let out = searchGames(f.query, list, lang);
  if (f.genre) out = out.filter((g) => g.genres.includes(f.genre!));
  if (f.ranked) out = out.filter((g) => g.sdk);
  return out;
}

export function applyWeb3Filters(list: GameManifest[], f: Web3Filters, lang: Locale = "es") {
  let out = searchGames(f.query, list, lang);
  if (f.genre) out = out.filter((g) => g.genres.includes(f.genre!));
  if (f.chain) out = out.filter((g) => g.chain?.name === f.chain);
  if (f.noWallet) out = out.filter(playableWithoutWallet);
  if (f.testnetOnly) out = out.filter((g) => g.chain?.network === "testnet");
  if (f.noSpend) out = out.filter(playableWithoutSpending);
  return out;
}

export function isFiltering(f: GeneralFilters | Web3Filters) {
  return Object.entries(f).some(([key, value]) => (key === "query" ? String(value).trim() !== "" : Boolean(value)));
}
