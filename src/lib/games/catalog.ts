import type { GameManifest } from "./types";
import { ecosystemGames } from "./ecosystem";

/**
 * Catálogo del hub. Para sumar un juego alcanza con poner su build web en
 * `public/games/<id>/` (o apuntar `entry` a otra URL que permita iframe) y
 * agregar su manifiesto acá.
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
    id: "lumen-dash",
    title: "Lumen Dash",
    tagline: "Esquivá asteroides en un carril de luz que no frena.",
    description:
      "Una nave, tres carriles y un campo de asteroides que se acelera cada diez segundos. Cambiá de carril antes del impacto y juntá lúmenes para multiplicar el puntaje. Partidas de un minuto, ideal para el celular.",
    genres: ["Arcade", "Runner"],
    entry: "/games/lumen-dash/index.html",
    controls: "Flechas o A/D en teclado. En el celular, tocá la mitad izquierda o derecha.",
    orientation: "any",
    author: { name: "Stellar Game Hub" },
    license: "MIT",
    origin: "original",
    sdk: true,
    achievements: [
      { id: "first-run", title: "Despegue", description: "Terminá tu primera partida." },
      { id: "score-500", title: "Velocidad de escape", description: "Llegá a 500 puntos." },
      { id: "score-2000", title: "Órbita alta", description: "Llegá a 2000 puntos." },
    ],
    cover: { from: "#1b1464", to: "#fdda24", glyph: "dash" },
    featured: true,
    releasedAt: "2026-11-28",
  },
  {
    id: "anchor-stack",
    title: "Anchor Stack",
    tagline: "Apilá bloques al ritmo justo. Lo que sobra, se cae.",
    description:
      "Cada bloque viene deslizándose y lo soltás con un toque. La parte que no queda encima de la torre se corta y el siguiente bloque es más chico. Si clavás el borde exacto, el bloque conserva su ancho.",
    genres: ["Arcade", "Timing"],
    entry: "/games/anchor-stack/index.html",
    controls: "Espacio, clic o toque para soltar el bloque.",
    orientation: "portrait",
    author: { name: "Stellar Game Hub" },
    license: "MIT",
    origin: "original",
    sdk: true,
    achievements: [
      { id: "first-run", title: "Primer ancla", description: "Terminá tu primera partida." },
      { id: "height-15", title: "Rascacielos", description: "Apilá 15 bloques." },
      { id: "perfect-5", title: "Pulso firme", description: "Encadená 5 bloques perfectos." },
    ],
    cover: { from: "#0f3d3e", to: "#3ddc97", glyph: "stack" },
    featured: true,
    releasedAt: "2026-11-28",
  },
  {
    id: "ledger-memory",
    title: "Ledger Memory",
    tagline: "Encontrá los pares antes de que cierre el ledger.",
    description:
      "Un tablero de cartas boca abajo con símbolos del cosmos. Dad vuelta dos por turno y encontrá todos los pares en la menor cantidad de movimientos. El puntaje premia la memoria, no la velocidad.",
    genres: ["Puzzle", "Memoria"],
    entry: "/games/ledger-memory/index.html",
    controls: "Clic o toque sobre las cartas.",
    orientation: "any",
    author: { name: "Stellar Game Hub" },
    license: "MIT",
    origin: "original",
    sdk: true,
    achievements: [
      { id: "first-run", title: "Primer cierre", description: "Completá un tablero." },
      { id: "sharp-mind", title: "Memoria de ledger", description: "Completá un tablero en 12 movimientos o menos." },
    ],
    cover: { from: "#3a0ca3", to: "#f72585", glyph: "memory" },
    releasedAt: "2026-11-28",
  },
  {
    id: "2048",
    title: "2048",
    tagline: "Deslizá y juntá fichas iguales hasta llegar a 2048.",
    description:
      "El clásico de código abierto de Gabriele Cirulli, corriendo sin modificaciones. Está acá para probar que el launcher abre cualquier juego web, use o no el SDK del hub.",
    genres: ["Puzzle"],
    entry: "/games/2048/index.html",
    controls: "Flechas del teclado o deslizar en el celular.",
    orientation: "any",
    author: { name: "Gabriele Cirulli", url: "https://github.com/gabrielecirulli/2048" },
    license: "MIT",
    licenseUrl: "/games/2048/LICENSE.txt",
    origin: "third-party",
    sdk: false,
    achievements: [],
    cover: { from: "#776e65", to: "#edc22e", glyph: "grid" },
    releasedAt: "2014-03-09",
  },
];

export const games: GameManifest[] = [...hubGames, ...ecosystemGames];

export function getGame(id: string) {
  return games.find((g) => g.id === id);
}

export const featuredGames = games.filter((g) => g.featured);

export function gamesByGenre(genre: string) {
  return games.filter((g) => g.genres.includes(genre));
}

export const allGenres = Array.from(new Set(games.flatMap((g) => g.genres))).sort();

/** Juegos que usan Stellar de verdad (wallet, contratos, pruebas on-chain). */
export const stellarGames = games.filter((g) => g.stellar);

/** Podio de Stellar Hacks: ZK Gaming, en orden de puesto. */
export const zkGamingWinners = games
  .map((g) => ({ g, place: Number(g.source?.match(/^Stellar Hacks: ZK Gaming, (\d)/)?.[1]) }))
  .filter((x) => x.place)
  .sort((a, b) => a.place - b.place)
  .map((x) => x.g);

/** Más nuevos primero; los que no tienen fecha conocida van al final. */
export const newestGames = [...games].sort((a, b) => (b.releasedAt ?? "").localeCompare(a.releasedAt ?? ""));
