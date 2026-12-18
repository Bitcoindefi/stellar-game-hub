import { games, genresOf, getGame } from "@/lib/games/catalog";
import { isOtherChain } from "@/lib/games/labels";
import type { GameManifest } from "@/lib/games/types";

/**
 * Qué ranking se pide: el de un juego, el de una categoría o el general.
 * Los rankings son una capa del hub: cuentan los juegos que reportan puntajes
 * (`sdk`), de "Juegos" y de Web3 en Stellar. Los de otras cadenas, nunca.
 */
export type RankingScope = { kind: "game"; game: GameManifest } | { kind: "genre"; genre: string } | { kind: "all" };

/** Los juegos que pueden tener ranking: todos menos los de otras cadenas. */
export const rankableGames = games.filter((g) => !isOtherChain(g));

/** Juegos que reportan puntajes al hub. */
export const rankedGames = rankableGames.filter((g) => g.sdk);

/** Géneros de los juegos que pueden tener ranking, con o sin juegos que reporten puntajes. */
export const rankingGenres = genresOf(rankableGames);

export function gamesInScope(scope: RankingScope): GameManifest[] {
  if (scope.kind === "game") return scope.game.sdk ? [scope.game] : [];
  if (scope.kind === "genre") return rankedGames.filter((g) => g.genres.includes(scope.genre));
  return rankedGames;
}

/** Lee `?juego=` o `?genero=`. Sin ninguno (o con uno que no existe) es el general. */
export function parseScope(params: URLSearchParams): RankingScope {
  const gameId = params.get("juego");
  if (gameId) {
    const game = getGame(gameId);
    if (game && !isOtherChain(game)) return { kind: "game", game };
  }
  const genre = params.get("genero");
  if (genre && rankingGenres.includes(genre)) return { kind: "genre", genre };
  return { kind: "all" };
}

export function scopeQuery(scope: RankingScope) {
  if (scope.kind === "game") return `juego=${encodeURIComponent(scope.game.id)}`;
  if (scope.kind === "genre") return `genero=${encodeURIComponent(scope.genre)}`;
  return "";
}
