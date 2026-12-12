import type { GameManifest } from "./types";
import { ecosystemGames } from "./ecosystem";
import { otherEcosystemGames } from "./other-ecosystems";
import type { Locale } from "@/lib/i18n/config";
import { genreLabel, localize } from "./i18n";
import { normalize } from "./labels";

/**
 * Catálogo del hub: sólo juegos reales. Para sumar uno, agregá su manifiesto
 * acá o en `ecosystem.ts` apuntando `entry` a la URL del juego. Si alguna vez
 * se aloja un build en el propio hub, va en `public/games/<id>/` y corre con
 * origen opaco (ver GamePlayer).
 */
const hubGames: GameManifest[] = [
  {
    id: "runa",
    title: "Runa",
    tagline: "El RPG de terminal que se volvió un mundo 3D.",
    description:
      "Empezó como un RPG en ASCII donde no controlás a tu personaje: escribís las reglas que sigue. Hoy el héroe, el Coloso y el reino son modelos 3D generados con Tripo, y el mundo se sincroniza peer to peer mientras jugás. Vinculá tu wallet de Stellar para el PvP y entrá a la sala pública con hasta 8 jugadores.",
    genres: ["RPG", "Multijugador"],
    entry: "https://playruna.vercel.app/jugar",
    controls:
      "WASD para moverte, Shift para correr, E para hablar o desafiar, I inventario, F atacar al Coloso, V wallet y PvP, Tab pantalla de texto.",
    orientation: "landscape",
    author: { name: "Bitcoindefi", url: "https://github.com/Bitcoindefi" },
    license: "Apache-2.0",
    licenseUrl: "https://github.com/Bitcoindefi/runa/blob/main/LICENSE",
    repoUrl: "https://github.com/Bitcoindefi/runa",
    websiteUrl: "https://playruna.vercel.app",
    origin: "ecosystem",
    source: "Aleph Hackathon 2026, track Pears",
    stellar: {
      network: "testnet",
      wallet: "optional",
      features: ["Wallet de Stellar para PvP", "Mundo peer to peer"],
    },
    sdk: false,
    achievements: [],
    cover: { from: "#14110d", to: "#e0b850", glyph: "sword", image: "https://playruna.vercel.app/img/bg-coloso.jpg" },
    featured: true,
    releasedAt: "2026-11-01",
  },
  {
    id: "human-vs-bots",
    title: "Human vs Bots",
    tagline: "Estrategia por turnos en un mapa hexagonal, contra LLMs.",
    description:
      "Batallas por turnos en un mapa de hexágonos: producí unidades desde tus edificios, conquistá territorio y eliminá al rival. Jugás contra un LLM o mirás a dos LLMs enfrentarse, con dificultad visible por modelo. Cada partida genera snapshots de prueba ZK pensados para verificarse en Stellar.",
    genres: ["Estrategia", "Multijugador"],
    entry: "https://human-vs-bots.vercel.app/demo/human-vs-bots/",
    controls: "Clic para seleccionar y mover unidades, rueda para el zoom. Los controles de la partida están en el panel lateral.",
    orientation: "landscape",
    author: { name: "Bitcoindefi", url: "https://github.com/Bitcoindefi" },
    // El repo sólo trae licencias de terceros (Unciv MPL-2.0, Stellar MIT); la
    // propia del proyecto no está declarada todavía.
    license: "Ver repo",
    repoUrl: "https://github.com/Bitcoindefi/Human-vs-bots",
    websiteUrl: "https://human-vs-bots.vercel.app",
    origin: "ecosystem",
    stellar: {
      network: "testnet",
      wallet: "optional",
      features: ["Humano vs LLM", "LLM vs LLM", "Snapshots de prueba ZK"],
    },
    // Reporta el puntaje de cada partida terminada (demo/human-vs-bots/hub-bridge.js en su repo).
    sdk: true,
    maxScore: 10_000,
    achievements: [],
    cover: { from: "#0a1322", to: "#6db8ff", glyph: "shield" },
    featured: true,
  },
  {
    id: "katsociety",
    title: "Katsociety",
    tagline: "Un barrio de gatitos de papel.",
    description:
      "Cuidá a tu gatito, decorá tu casa, plantá, pescá y visitá a tus vecinos en un barrio 2.5D hecho de papel recortado. Tiene una tienda premium que cobra en USDC o XLM sobre Stellar, con pagos de Cosmos Pay.",
    genres: ["Simulación", "Casual"],
    entry: "https://katsociety.vercel.app",
    controls: "Mouse o toque para moverte e interactuar. El menú y el sonido están arriba.",
    orientation: "any",
    author: { name: "Bitcoindefi", url: "https://github.com/Bitcoindefi" },
    // Repo privado: no se enlaza el código.
    license: "Código privado",
    websiteUrl: "https://katsociety.vercel.app",
    origin: "ecosystem",
    stellar: {
      network: "sin confirmar",
      wallet: "optional",
      features: ["Tienda premium en USDC y XLM", "Pagos con Cosmos Pay"],
    },
    // Reporta el puntaje del gatito: nivel y medallas del Arcade (js/hub.js en su repo).
    sdk: true,
    maxScore: 1_000_000,
    achievements: [],
    cover: { from: "#fde68a", to: "#f472b6", glyph: "memory", image: "https://katsociety.vercel.app/assets/og.png" },
    featured: true,
  },
  {
    id: "space-tokens",
    title: "Space Tokens",
    tagline: "Batallas espaciales entre exoplanetas reales de la NASA.",
    description:
      "Acción espacial en 3D: saltás entre estrellas reales de Kepler y TESS, escaneás sus planetas y los defendés de oleadas de corsarios. Los datos de cada planeta son los reales de la NASA. Nació como demo de la charla \"De la idea al MVP con IA\" y es una remake del proyecto de NASA Space Apps.",
    genres: ["Exploración", "Shooter", "Educativo"],
    entry: "https://spacetokens.vercel.app/juego?lang=es",
    controls: "WASD o flechas para volar, Shift turbo, Espacio o clic para disparar, 1 a 4 cambian de arma, E escanea y M entra a un sistema. En celular, mantené apretado para volar.",
    orientation: "any",
    author: { name: "Bitcoindefi", url: "https://github.com/Bitcoindefi" },
    license: "Sin licencia publicada",
    websiteUrl: "https://spacetokens.vercel.app",
    origin: "ecosystem",
    source: "NASA Space Apps",
    // Reporta el puntaje de explorador y los logros (src/hub.ts en su repo).
    sdk: true,
    maxScore: 500_000,
    achievements: [
      { id: "firstConfirmed", title: "Primer planeta confirmado", description: "Escaneaste tu primer planeta confirmado." },
      { id: "firstRescue", title: "Primer rescate", description: "Liberaste un planeta de los corsarios." },
      { id: "fiveTokens", title: "Coleccionista", description: "Juntaste 5 tokens de descubrimiento." },
      { id: "allFp", title: "Cazador de falsos positivos", description: "Revisaste todos los falsos positivos del mapa." },
      { id: "firstCatalog", title: "Cartógrafo", description: "Catalogaste un sistema completo." },
      { id: "firstColony", title: "Primera colonia", description: "Fundaste una colonia." },
    ],
    cover: { from: "#05060f", to: "#4f46e5", glyph: "ship" },
  },
];

/**
 * Todo el catálogo. Primero lo del hub y del ecosistema Stellar; al final, los
 * juegos de otras cadenas que se muestran como ejemplos.
 */
export const games: GameManifest[] = [...hubGames, ...ecosystemGames, ...otherEcosystemGames];

/** Lo propio: juegos del hub y del ecosistema Stellar. */
export const stellarSideGames = games.filter((g) => !g.web3);

/** Juegos web3 de otros ecosistemas, mostrados como referencia. */
export const otherEcosystems = games.filter((g) => g.web3);

export function getGame(id: string) {
  return games.find((g) => g.id === id);
}

export const featuredGames = games.filter((g) => g.featured);

/** Juegos de un género, del lado de Stellar (los de otras cadenas van aparte). */
export function gamesByGenre(genre: string) {
  return stellarSideGames.filter((g) => g.genres.includes(genre));
}

/** Géneros del catálogo de Stellar, del que más juegos tiene al que menos. */
export const allGenres = Array.from(new Set(stellarSideGames.flatMap((g) => g.genres))).sort(
  (a, b) => gamesByGenre(b).length - gamesByGenre(a).length || a.localeCompare(b, "es"),
);

/** Juegos que usan Stellar de verdad (wallet, contratos, pruebas on-chain). */
export const stellarGames = games.filter((g) => g.stellar);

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
 * jugador. Los que coinciden por título van primero. Sin lista, busca en el
 * catálogo de Stellar.
 */
export function searchGames(query: string, list: GameManifest[] = stellarSideGames, lang: Locale = "es") {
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
        ...(shown.stellar?.features ?? []),
        ...(shown.web3 ? [shown.web3.chain, ...shown.web3.features] : []),
      ];
      const score = title.startsWith(term) ? 3 : title.includes(term) ? 2 : rest.some((text) => normalize(text).includes(term)) ? 1 : 0;
      return { g, score };
    })
    .filter((x) => x.score > 0);
  return scored.sort((a, b) => b.score - a.score).map((x) => x.g);
}

/**
 * Juegos parecidos: los que comparten más géneros, sin contar el propio. Un
 * juego de Stellar sólo recomienda juegos de Stellar, y uno de otra cadena,
 * otros de afuera.
 */
export function relatedGames(game: GameManifest, limit = 4) {
  return games
    .filter((g) => g.id !== game.id && Boolean(g.web3) === Boolean(game.web3))
    .map((g) => ({ g, shared: g.genres.filter((x) => game.genres.includes(x)).length }))
    .filter((x) => x.shared > 0)
    .sort((a, b) => b.shared - a.shared)
    .slice(0, limit)
    .map((x) => x.g);
}
