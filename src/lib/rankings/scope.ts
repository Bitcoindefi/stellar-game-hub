import { allGenres, getGame, stellarSideGames } from "@/lib/games/catalog";
import type { GameManifest } from "@/lib/games/types";

/**
 * Qué ranking se pide: el de un juego, el de una categoría o el general.
 * Sólo cuentan los juegos del lado de Stellar que reportan puntajes (`sdk`).
 */
export type RankingScope = { kind: "game"; game: GameManifest } | { kind: "genre"; genre: string } | { kind: "all" };

/** Juegos que reportan puntajes al hub. */
export const rankedGames = stellarSideGames.filter((g) => g.sdk);

/** Géneros de los juegos de Stellar, con o sin juegos que reporten puntajes. */
export const rankingGenres = allGenres.filter((genre) => stellarSideGames.some((g) => g.genres.includes(genre)));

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
    if (game && !game.web3) return { kind: "game", game };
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
