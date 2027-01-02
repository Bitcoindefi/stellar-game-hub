import { cacheLife } from "next/cache";
import { games } from "@/lib/games/catalog";
import { cachedModels } from "@/lib/models/search";
import { ARCADE_ADDRESSES, FAKE_ARCADE, getArcade, type Row } from "@/lib/stellar/arcade";
import { NotARun, checkTransaction, type CheckedTransaction } from "@/lib/stellar/verify-tx";
import { removedGameIds } from "@/lib/takedowns/store";
import { readDoc, readStarter } from "./files";
import type { McpServer } from "./protocol";
import { hubServer } from "./tools";

/**
 * El servidor MCP del hub con sus datos de verdad: el catálogo, Polyfork y el
 * contrato. Lo que sale a la red se guarda un rato, porque un POST no pasa por la
 * caché de la CDN.
 */

/** Cambia cuando cambian las herramientas. */
const VERSION = "1.5.0";

async function leaderboard(gameId: string, day: number | null): Promise<{ day: number; rows: Row[] }> {
  "use cache";
  cacheLife({ stale: 30, revalidate: 60, expire: 3600 });
  const arcade = await getArcade();
  const rules = arcade?.rulesOf(gameId);
  if (!arcade || !rules) throw new Error(`sin contrato de reglas: ${gameId}`);
  const asked = day ?? (await arcade.day());
  return { day: asked, rows: await arcade.top(rules, asked) };
}

async function verify(hash: string): Promise<CheckedTransaction | string> {
  "use cache";
  cacheLife({ stale: 60, revalidate: 300, expire: 3600 });
  try {
    return await checkTransaction(hash);
  } catch (e) {
    if (e instanceof NotARun) return e.message;
    throw e;
  }
}

export const mcpServer: McpServer = hubServer(
  {
    doc: readDoc,
    starter: readStarter,
    models: cachedModels,
    async games() {
      const removed = await removedGameIds();
      return games.filter((game) => !removed.has(game.id));
    },
    verifiedGames: ARCADE_ADDRESSES && !FAKE_ARCADE ? Object.keys(ARCADE_ADDRESSES.rules) : [],
    leaderboard,
    verify,
  },
  VERSION,
);
