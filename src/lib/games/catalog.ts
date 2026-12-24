import type { GameManifest } from "./types";
import { devGames } from "./dev-games";
import { ecosystemGames } from "./ecosystem";
import { openSourceGames } from "./open-source";
import { portGames } from "./ports";
import { otherEcosystemGames } from "./other-ecosystems";
import type { Locale } from "@/lib/i18n/config";
import { genreLabel, localize } from "./i18n";
import { isOtherChain, isStellarWeb3, normalize, section } from "./labels";

/**
 * Catálogo del hub: sólo juegos reales. Para sumar uno, agregá su manifiesto
 * acá o en `ecosystem.ts` apuntando `entry` a la URL del juego. Un build
 * alojado va en `public/games/<id>/`, con `openSource` completo (ver
 * credits.ts), y se carga del origen de juegos si hay uno (ver playEntry en
 * frame-policy.ts).
 *
 * Cada juego propio está en la sección que corresponde a lo que hace el juego
 * mismo, revisado en su código el 2026-12-18:
 *  - Runa: el build web trae Freighter y llama a un contrato de duelos en
 *    testnet que cobra la apuesta en un token (lib/stellar-testnet.json y
 *    contracts/duel-arena en su repo). Web3.
 *  - Human vs Bots: el botón "Connect wallet" es una simulación
 *    (StellarGameService en demo/human-vs-bots/game.js devuelve una dirección
 *    y hashes falsos) y sólo le manda puntajes al hub. Juegos.
 *  - Katsociety: tienda premium que cobra XLM con Stellar Wallets Kit; su
 *    /api/config dice testnet. Web3. Aparte, fuera de la cadena, vende
 *    goldpaws con dinero real por MercadoPago (pesos, cobro real) y el Farol
 *    Dorado da un premio al azar que se paga con goldpaws (js/premium.js).
 *  - Space Tokens: el build no trae wallet ni llamadas a una cadena; sólo
 *    puntajes al hub. Juegos.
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
    origin: "original",
    source: "Aleph Hackathon 2026, track Pears",
    chain: {
      name: "Stellar",
      network: "testnet",
      wallet: "optional",
      // El duelo PvP deposita una apuesta en un token de testnet (contracts/duel-arena).
      spend: "optional",
      assets: ["token", "estado-onchain"],
      tradable: false,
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
      "Batallas por turnos en un mapa de hexágonos: producí unidades desde tus edificios, conquistá territorio y eliminá al rival. Jugás contra un LLM o mirás a dos LLMs enfrentarse, con dificultad visible por modelo.",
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
    origin: "original",
    // Sin `chain`: la wallet del juego es una simulación (ver arriba).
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
      "Cuidá a tu gatito, decorá tu casa, plantá, pescá y visitá a tus vecinos en un barrio 2.5D hecho de papel recortado. Tiene una tienda premium: en la cadena cobra USDC o XLM de testnet, con pagos de Cosmos Pay, y aparte vende monedas del juego con dinero real.",
    genres: ["Simulación", "Casual"],
    entry: "https://katsociety.vercel.app",
    controls: "Mouse o toque para moverte e interactuar. El menú y el sonido están arriba.",
    orientation: "any",
    author: { name: "Bitcoindefi", url: "https://github.com/Bitcoindefi" },
    // Repo privado: no se enlaza el código.
    license: "Código privado",
    websiteUrl: "https://katsociety.vercel.app",
    origin: "original",
    chain: {
      name: "Stellar",
      // Su /api/config dice testnet (revisado el 2026-12-18). Si pasa a la red
      // pública, esto va en "mainnet" y la ficha pide confirmar 18+.
      network: "testnet",
      wallet: "optional",
      spend: "optional",
      assets: ["pagos-cripto"],
      tradable: false,
      features: ["Tienda premium en USDC y XLM de testnet", "Pagos con Cosmos Pay"],
    },
    // Fuera de la cadena: goldpaws (Huellitas) por MercadoPago, en pesos y con
    // cobro real, y el Farol Dorado, un premio al azar que se paga con
    // goldpaws. Decisión del dueño (2026-12-18): sin 18+, sólo el aviso "Tiene
    // compras con dinero real y premios al azar" en la ficha y antes de jugar
    // (ver realMoneyNotice).
    realMoney: { purchases: true, randomRewards: true },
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
    tagline: "Explorá exoplanetas reales de la NASA y hacé contacto con civilizaciones alienígenas.",
    description:
      "Exploración espacial en 3D: piloteás tu nave y bajás sin cortes desde el mapa de la galaxia hasta volar al ras de cada planeta. Sobrevolás mundos vivos, de lava, de hielo y gigantes de gas con tormentas; levantás animales y plantas con el rayo, los llevás en la bodega y los entregás o vendés en los pueblos que te hacen encargos. Las estrellas y los planetas son los reales de Kepler y TESS: al escanearlos ves qué dice la NASA de cada uno. En el mapa hay civilizaciones inventadas con fronteras en disputa: aceptás encargos de sus embajadores, sellás pactos y mediás treguas. Cerca de las fronteras puede haber incursiones cortas de corsarios: siempre se avisan antes de saltar y se pueden apagar. Los datos de los planetas son los reales de la NASA; las civilizaciones y la vida de cada mundo son ficción. Nació como demo de la charla \"De la idea al MVP con IA\" y es una remake del proyecto de NASA Space Apps.",
    // Exploración y diplomacia primero; el combate volvió el 22/12/2026 como
    // incursiones opcionales (README de leocagli/spacetokens-3d).
    genres: ["Exploración", "Estrategia", "Educativo"],
    // En el deploy de hoy la raíz es una portada ("Iniciar juego") y el juego
    // vive en /juego. El README del repo ya dice que /juego va a redirigir a
    // la raíz conservando la query: si pasa, este link sigue andando.
    entry: "https://spacetokens.vercel.app/?lang=es",
    controls:
      "WASD o flechas para volar y Shift para el turbo. La rueda, las teclas + y - o dos dedos acercan y alejan: del mapa de la galaxia al sistema, a la órbita y al vuelo bajo. Sobre un planeta, mantené Espacio para usar la herramienta elegida: 1 es el rayo y 2 el escáner. M abre el mapa, C centra la nave y N silencia. En el mapa, tocá una estrella para verla y otra vez para saltar. Si hay corsarios, Espacio o clic dispara. En celular todo está en la cabina: los botones + y - acercan y alejan y el botón grande usa la herramienta.",
    orientation: "any",
    author: { name: "Bitcoindefi", url: "https://github.com/Bitcoindefi" },
    license: "Sin licencia publicada",
    websiteUrl: "https://spacetokens.vercel.app",
    origin: "original",
    source: "NASA Space Apps",
    // Reporta el puntaje de explorador y los logros (src/hub.ts en su repo).
    sdk: true,
    maxScore: 500_000,
    achievements: [
      { id: "firstConfirmed", title: "Primer planeta confirmado", description: "Escaneaste tu primer planeta confirmado." },
      // El id quedó del modo con combate; en el juego hoy es "Primer contacto".
      { id: "firstRescue", title: "Primer contacto", description: "Abriste relaciones diplomáticas con una civilización." },
      { id: "fiveTokens", title: "Coleccionista", description: "Juntaste 5 tokens de descubrimiento." },
      { id: "allFp", title: "Cazador de falsos positivos", description: "Revisaste todos los falsos positivos del mapa." },
      { id: "firstCatalog", title: "Cartógrafo", description: "Catalogaste un sistema completo." },
      { id: "firstColony", title: "Primera colonia", description: "Fundaste una colonia." },
    ],
    cover: { from: "#05060f", to: "#4f46e5", glyph: "ship" },
  },
];

/**
 * Todo el catálogo. Primero lo del hub; después los juegos open source que
 * el hub aloja (open-source.ts), los ports web no oficiales (ports.ts), el
 * ecosistema Stellar y al final los juegos
 * de otras cadenas. Los de prueba (dev-games.ts) sólo
 * existen en un build local con `NEXT_PUBLIC_SGH_DEV_GAMES=1`.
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
function shelfOf(game: GameManifest) {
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
