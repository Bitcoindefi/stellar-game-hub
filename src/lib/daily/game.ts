import { getGame } from "@/lib/games/catalog";
import { canPlayDaily } from "@/lib/games/frame-policy";
import type { GameManifest } from "@/lib/games/types";
import { ARCADE_ADDRESSES, ARCADE_ON, FAKE_ARCADE } from "@/lib/stellar/arcade";

/**
 * Los juegos del Desafío diario. El principal es 2048 y, en desarrollo, la
 * página de prueba del protocolo si 2048 todavía no está habilitado (ver
 * games/dev-games.ts). Los demás van después, cada uno en `/desafio/<id>`.
 */
const MAIN = ["2048", "_diario"];
const OTHERS = ["apagon"];

/** El juego, si tiene todo para repartir partidas. Sin contrato de reglas no hay contra qué verificar. */
function playable(id: string): GameManifest | null {
  const game = getGame(id);
  return ARCADE_ON && game && canPlayDaily(game) && (FAKE_ARCADE || ARCADE_ADDRESSES?.rules[id]) ? game : null;
}

/** null si el Desafío diario está apagado: sin contratos desplegados, o sin un juego habilitado. */
export const dailyGame = MAIN.map(playable).find((game) => game !== null) ?? null;

/** Todos, con el principal adelante. Vacía si el desafío está apagado. */
export const dailyGames: GameManifest[] = dailyGame ? [dailyGame, ...OTHERS.map(playable).filter((game) => game !== null)] : [];

export const getDailyGame = (id: string) => dailyGames.find((game) => game.id === id) ?? null;

/** true si el juego habla de partidas verificadas con el hub (ver `hubInit`). */
export const hasVerifiedRuns = (game: GameManifest) => getDailyGame(game.id) !== null;

const isMain = (gameId: string) => gameId === (dailyGame?.id ?? MAIN[0]);

/** La pantalla del desafío de un juego. */
export const dailyHref = (gameId: string) => (isMain(gameId) ? "/desafio" : `/desafio/${gameId}`);
/** El tablero de hoy, listo para jugar. */
export const dailyPlayHref = (gameId: string) => `${dailyHref(gameId)}/jugar`;
/** Su tabla verificada, adentro del ranking. */
export const dailyRankingHref = (gameId: string) => `/ranking?verificado=${isMain(gameId) ? 1 : gameId}`;
export const replayHref = (gameId: string, day: number, player: string) => `/desafio/ver?dia=${day}&jugador=${player}${isMain(gameId) ? "" : `&juego=${gameId}`}`;
