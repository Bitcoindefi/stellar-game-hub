import type { GameManifest } from "./types";
import { devGames } from "./dev-games";
import { ecosystemGames } from "./ecosystem";
import { hubGames } from "./hub-games";
import { openSourceGames } from "./open-source";
import { portGames } from "./ports";
import { otherEcosystemGames } from "./other-ecosystems";
import type { Locale } from "@/lib/i18n/config";
import { genreLabel, localize } from "./i18n";
import { isOtherChain, isStellarWeb3, normalize, section } from "./labels";

/**
 * Catálogo del hub: sólo juegos reales. La ficha de cada juego propio o
 * alojado (manifiesto, textos en inglés y capturas) está en su archivo,
 * `fichas/<id>.ts`; los de otros sitios, en `ecosystem.ts` y
 * `other-ecosystems.ts`. Un build alojado va en `public/games/<id>/`, con
 * `openSource` completo (ver credits.ts), y se carga del origen de juegos si
 * hay uno (ver playEntry en frame-policy.ts).
 *
 * El orden: primero lo del hub (hub-games.ts); después los juegos open source que
 * el hub aloja (open-source.ts), los ports web no oficiales (ports.ts), el
 * ecosistema Stellar y al final los juegos de otras cadenas. Los de prueba
 * (dev-games.ts) sólo existen en un build local con
 * `NEXT_PUBLIC_SGH_DEV_GAMES=1`.
 */
export const games: GameManifest[] = [...hubGames, ...openSourceGames, ...portGames, ...ecosystemGames, ...otherEcosystemGames, ...devGames];

/** Sección "Juegos": los que no tocan ninguna cadena. */
export const generalGames = games.filter((g) => section(g) === "juegos");

/** Sección "Web3": los que tocan una cadena, de Stellar o de otra. */
export const web3Games = games.filter((g) => section(g) === "web3");

/** Web3 en Stellar. */
export const stellarWeb3Games = games.filter(isStellarWeb3);

/** Web3 en otras cadenas, elegidos a mano. */
export const otherChainGames = games.filter(isOtherChain);

export function getGame(id: string) {
  return games.find((g) => g.id === id);
}

export const featuredGames = games.filter((g) => g.featured);

/** Juegos de un género dentro de una lista (por defecto, la sección "Juegos"). */
export function gamesByGenre(genre: string, list: GameManifest[] = generalGames) {
  return list.filter((g) => g.genres.includes(genre));
}

/** Géneros de una lista, del que más juegos tiene al que menos. */
export function genresOf(list: GameManifest[]) {
  return Array.from(new Set(list.flatMap((g) => g.genres))).sort(
    (a, b) => gamesByGenre(b, list).length - gamesByGenre(a, list).length || a.localeCompare(b, "es"),
  );
}

/** Géneros de la sección "Juegos". */
export const allGenres = genresOf(generalGames);

/** Géneros de Web3 en Stellar. */
export const web3Genres = genresOf(stellarWeb3Games);

/** Cadenas de una lista, en el orden en que aparecen. */
export function chainsOf(list: GameManifest[]) {
  return Array.from(new Set(list.flatMap((g) => (g.chain ? [g.chain.name] : []))));
}

/** Podio de Stellar Hacks: ZK Gaming, en orden de puesto. */
export const zkGamingWinners = games
  .map((g) => ({ g, place: Number(g.source?.match(/^Stellar Hacks: ZK Gaming, (\d+)/)?.[1]) }))
  .filter((x) => x.place)
  .sort((a, b) => a.place - b.place)
  .map((x) => x.g);

/** Más nuevos primero; los que no tienen fecha conocida van al final. */
export const newestGames = [...games].sort((a, b) => (b.releasedAt ?? "").localeCompare(a.releasedAt ?? ""));

/**
 * Búsqueda del catálogo: título, géneros, autor y bajada, sin distinguir
 * tildes ni mayúsculas, sobre los textos del idioma que está viendo el
 * jugador. Los que coinciden por título van primero. Sin lista, busca en la
 * sección "Juegos".
 */
export function searchGames(query: string, list: GameManifest[] = generalGames, lang: Locale = "es") {
  const term = normalize(query);
  if (!term) return list;
  const scored = list
    .map((g) => {
      const shown = localize(g, lang);
      const title = normalize(shown.title);
      const rest = [
        ...shown.genres.map((genre) => genreLabel(genre, lang)),
        shown.author.name,
        shown.tagline,
        ...(shown.chain ? [shown.chain.name, ...shown.chain.features] : []),
      ];
      const score = title.startsWith(term) ? 3 : title.includes(term) ? 2 : rest.some((text) => normalize(text).includes(term)) ? 1 : 0;
      return { g, score };
    })
    .filter((x) => x.score > 0);
  return scored.sort((a, b) => b.score - a.score).map((x) => x.g);
}

/** Con quién se compara un juego para recomendar: su sección, y en Web3, su cadena. */
export function shelfOf(game: GameManifest) {
  if (section(game) === "juegos") return "juegos";
  return isStellarWeb3(game) ? "stellar" : "otras";
}

/**
 * Juegos parecidos: los que comparten más géneros, sin contar el propio. Cada
 * sección recomienda sólo de la suya: un juego de "Juegos" nunca lleva a uno
 * Web3, y uno de Stellar no lleva a otra cadena.
 */
export function relatedGames(game: GameManifest, limit = 4) {
  const shelf = shelfOf(game);
  return games
    .filter((g) => g.id !== game.id && shelfOf(g) === shelf)
    .map((g) => ({ g, shared: g.genres.filter((x) => game.genres.includes(x)).length }))
    .filter((x) => x.shared > 0)
    .sort((a, b) => b.shared - a.shared)
    .slice(0, limit)
    .map((x) => x.g);
}
