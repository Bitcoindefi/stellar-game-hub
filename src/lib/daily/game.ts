import { getGame } from "@/lib/games/catalog";
import { canPlayDaily } from "@/lib/games/frame-policy";
import type { GameManifest } from "@/lib/games/types";
import { ARCADE_ADDRESSES, ARCADE_ON, FAKE_ARCADE } from "@/lib/stellar/arcade";

/**
 * El juego del Desafío diario: 2048 y, en desarrollo, la página de prueba del
 * protocolo si 2048 todavía no está habilitado (ver games/dev-games.ts).
 */
const CANDIDATES = ["2048", "_diario"];

function findDailyGame(): GameManifest | null {
  if (!ARCADE_ON) return null;
  for (const id of CANDIDATES) {
    const game = getGame(id);
    // Sin contrato de reglas no hay contra qué verificar.
    if (game && canPlayDaily(game) && (FAKE_ARCADE || ARCADE_ADDRESSES?.rules[id])) return game;
  }
  return null;
}

/** null si el Desafío diario está apagado: sin contratos desplegados, o sin un juego habilitado. */
export const dailyGame = findDailyGame();

/** true si el juego habla de partidas verificadas con el hub (ver `hubInit`). */
export const hasVerifiedRuns = (game: GameManifest) => dailyGame?.id === game.id;

/** La ficha de cada logro del contrato, en el orden de sus bits. */
export const BADGE_TILES = [512, 1024, 2048, 4096, 8192] as const;

export const badgeTiles = (mask: number): number[] => BADGE_TILES.filter((_, bit) => mask & (1 << bit));

export const replayHref = (day: number, player: string) => `/desafio/ver?dia=${day}&jugador=${player}`;
