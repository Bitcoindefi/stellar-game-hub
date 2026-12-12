/**
 * Directorio de juegos web3 de otros ecosistemas, armado por
 * scripts/scrape-web3-games.ts a partir de directorios públicos. Acá vive la
 * parte sin red: leer lo que devuelve cada fuente, limpiarlo y unirlo.
 *
 * Todo lo que llega de una fuente es dato ajeno y no confiable: sólo se
 * guardan un nombre corto, una URL https y la cadena. Nunca descripciones (son
 * de sus autores) ni nada que se pueda ejecutar.
 */

export type SourceId = "base" | "monad" | "cartridge" | "defillama";

export type DirectoryGame = {
  name: string;
  url: string;
  chain: string;
  source: SourceId;
};

export type DirectorySource = {
  id: SourceId;
  name: string;
  /** Página pública de la fuente, para citarla. */
  url: string;
  /** Qué es, en una línea (español e inglés). */
  about: { es: string; en: string };
};

export const SOURCES: DirectorySource[] = [
  {
    id: "base",
    name: "Base Ecosystem",
    url: "https://www.base.org/ecosystem",
    about: { es: "Directorio oficial de Base, categoría gaming.", en: "Base's official directory, gaming category." },
  },
  {
    id: "monad",
    name: "Monad Protocols",
    url: "https://github.com/monad-xyz/protocols",
    about: { es: "Registro oficial de protocolos de Monad, categoría gaming.", en: "Monad's official protocol registry, gaming category." },
  },
  {
    id: "cartridge",
    name: "Cartridge Controller",
    url: "https://github.com/cartridge-gg/presets",
    about: {
      es: "Juegos de Starknet que usan la cuenta de Cartridge.",
      en: "Starknet games that use the Cartridge account.",
    },
  },
  {
    id: "defillama",
    name: "DefiLlama",
    url: "https://defillama.com/protocols/Gaming",
    about: { es: "Protocolos de la categoría Gaming, en todas las cadenas.", en: "Protocols in the Gaming category, across all chains." },
  },
];

const MAX_NAME = 60;

/** Nombre de una línea, sin caracteres de control. null si no queda nada. */
export function cleanName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value
    .replace(/\s+/g, " ")
    .replace(/[^\P{C}]/gu, "")
    .trim()
    .slice(0, MAX_NAME)
    .trim();
  return name || null;
}

/**
 * Una URL que se pueda linkear: https, sin usuario ni contraseña, sin
 * parámetros de campaña. null si no sirve.
 */
export function cleanUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  let url: URL;
  try {
    url = new URL(value.trim().replace(/^http:\/\//i, "https://"));
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password || !url.hostname.includes(".")) return null;
  url.hash = "";
  for (const key of [...url.searchParams.keys()]) {
    if (/^(utm_|ref$|referral|fbclid|gclid)/i.test(key)) url.searchParams.delete(key);
  }
  return url.toString().replace(/\/$/, "");
}

/** El dominio sin "www.", para comparar el mismo sitio entre fuentes. */
export function hostOf(url: string) {
  return new URL(url).hostname.replace(/^www\./, "").toLowerCase();
}

const CHAIN_NAMES: Record<string, string> = {
  binance: "BNB Chain",
  bsc: "BNB Chain",
  "op mainnet": "Optimism",
  "zksync era": "ZKsync",
  "polygon zkevm": "Polygon zkEVM",
  "immutable zkevm": "Immutable",
};

export function chainName(value: unknown): string | null {
  const name = cleanName(value);
  if (!name) return null;
  return CHAIN_NAMES[name.toLowerCase()] ?? name;
}

function entry(name: unknown, url: unknown, chain: unknown, source: SourceId): DirectoryGame | null {
  const n = cleanName(name);
  const u = cleanUrl(url);
  const c = chainName(chain);
  return n && u && c ? { name: n, url: u, chain: c, source } : null;
}

const asArray = (data: unknown): unknown[] => (Array.isArray(data) ? data : data && typeof data === "object" ? Object.values(data) : []);
const asRecord = (value: unknown): Record<string, unknown> => (value && typeof value === "object" ? (value as Record<string, unknown>) : {});

/** base/web, apps/web/src/data/ecosystem.json: los de subcategoría "gaming". */
export function fromBase(data: unknown): DirectoryGame[] {
  return asArray(data)
    .map(asRecord)
    .filter((p) => typeof p.subcategory === "string" && /\bgaming\b/i.test(p.subcategory))
    .map((p) => entry(p.name, p.url, "Base", "base"))
    .filter((g): g is DirectoryGame => g !== null);
}

/** monad-xyz/protocols, protocols-mainnet.json: los que tienen una categoría "Gaming::". */
export function fromMonad(data: unknown): DirectoryGame[] {
  return asArray(data)
    .map(asRecord)
    .filter((p) => p.live !== false && Array.isArray(p.categories) && p.categories.some((c) => typeof c === "string" && c.startsWith("Gaming::")))
    .map((p) => entry(p.name, asRecord(p.links).project, "Monad", "monad"))
    .filter((g): g is DirectoryGame => g !== null);
}

/** Presets que no son juegos: la propia Cartridge, su tienda de créditos, su launcher. */
const CARTRIDGE_SKIP = new Set(["cartridge", "credit", "arcade", "slot", "profile"]);

/**
 * cartridge-gg/presets, configs/<id>/config.json: los que corren en la mainnet
 * de Starknet. El sitio sale del primer origen sin comodín.
 */
export function fromCartridge(configs: { id: string; config: unknown }[]): DirectoryGame[] {
  return configs
    .filter(({ id }) => !CARTRIDGE_SKIP.has(id))
    .map(({ id, config }) => {
      const c = asRecord(config);
      if (!("SN_MAIN" in asRecord(c.chains))) return null;
      const origins = (Array.isArray(c.origin) ? c.origin : [c.origin]).filter((o): o is string => typeof o === "string");
      // Fuera los comodines, los ids de apps móviles (com.algo.app) y los entornos de prueba.
      const origin = origins.find((o) => !o.includes("*") && !/localhost|^com\.|^connect\.|staging|\.vercel\.app$|\.railway\.app$/.test(o));
      const name = asRecord(c.theme).name ?? id;
      return origin ? entry(name, `https://${origin}`, "Starknet", "cartridge") : null;
    })
    .filter((g): g is DirectoryGame => g !== null);
}

/** api.llama.fi/protocols: los de categoría Gaming. */
export function fromDefiLlama(data: unknown): DirectoryGame[] {
  return asArray(data)
    .map(asRecord)
    .filter((p) => typeof p.category === "string" && /gaming/i.test(p.category))
    .map((p) => {
      const chains = Array.isArray(p.chains) ? p.chains : [];
      const chain = typeof p.chain === "string" && !/multi-?chain/i.test(p.chain) ? p.chain : chains[0];
      return entry(p.name, p.url, chain, "defillama");
    })
    .filter((g): g is DirectoryGame => g !== null);
}

/**
 * Une las listas: un sitio aparece una sola vez (gana la primera fuente que lo
 * trae), se sacan los que ya están en el catálogo del hub y todo lo de
 * Stellar, que tiene su propio lugar. Ordenado por cadena y nombre.
 */
export function mergeDirectory(lists: DirectoryGame[][], excludeHosts: Iterable<string> = []): DirectoryGame[] {
  const seen = new Set([...excludeHosts].map((h) => h.replace(/^www\./, "").toLowerCase()));
  const out: DirectoryGame[] = [];
  for (const game of lists.flat()) {
    if (/^stellar$/i.test(game.chain)) continue;
    const host = hostOf(game.url);
    // El mismo juego puede venir con dos dominios (web y móvil): cuenta una vez por cadena.
    const title = `${game.chain}|${game.name}`.toLowerCase();
    if (seen.has(host) || seen.has(title)) continue;
    seen.add(host);
    seen.add(title);
    out.push(game);
  }
  return out.sort((a, b) => a.chain.localeCompare(b.chain) || a.name.localeCompare(b.name));
}

/** La forma del archivo generado (src/lib/web3-directory/directory.json). */
export type DirectoryFile = {
  generatedAt: string;
  sources: { id: SourceId; found: number; listed: number; error: string | null }[];
  games: DirectoryGame[];
};
