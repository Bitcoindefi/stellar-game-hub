import file from "./directory.json";
import type { DirectoryFile } from "./parse";

/** El directorio generado por `pnpm scrape:web3` (ver scripts/scrape-web3-games.ts). */
export const directory = file as DirectoryFile;

/** Cadenas del directorio con cuántos juegos tiene cada una, de más a menos. */
export const directoryChains = [...directory.games.reduce((m, g) => m.set(g.chain, (m.get(g.chain) ?? 0) + 1), new Map<string, number>())]
  .map(([chain, count]) => ({ chain, count }))
  .sort((a, b) => b.count - a.count || a.chain.localeCompare(b.chain));
