import type { ChainAsset, ChainInfo, CoverGlyph, GameManifest } from "./types";

/**
 * Juegos web3 de otros ecosistemas. No son de Stellar: están acá como
 * ejemplos de lo que se está haciendo en otras cadenas, para jugarlos y
 * compararlos con lo que hay en el hub.
 *
 * Criterio para entrar: se juega en el navegador, está en línea y es conocido
 * en su ecosistema. Todos usan mainnet (activos reales) y se abren siempre en
 * su propio sitio, nunca adentro del hub: `embeddable` va en false. Quedan
 * afuera los que están cambiando de cadena o cuya cadena está por cerrar
 * (DeFi Kingdoms, Onchain Heroes): la ficha diría algo que deja de ser cierto.
 *
 * Los datos salen de los sitios de cada juego y de directorios públicos
 * (revisados en diciembre de 2026). El hub no está afiliado a ninguno. Sus
 * textos en inglés van en `i18n.ts`, igual que los del resto del catálogo.
 */
type Entry = {
  id: string;
  title: string;
  tagline: string;
  description: string;
  genres: string[];
  url: string;
  author: string;
  chain: string;
  /** Si hace falta una wallet. Todos se pueden empezar sin conectar una propia. */
  wallet: ChainInfo["wallet"];
  /** Todos se empiezan gratis; gastar es opcional (tierras, tickets, cartas). */
  spend: ChainInfo["spend"];
  assets: ChainAsset[];
  features: string[];
  cover: { from: string; to: string; glyph: CoverGlyph };
  orientation?: GameManifest["orientation"];
};

const entries: Entry[] = [
  {
    id: "pixels",
    title: "Pixels",
    tagline: "Granja y vida social en un mundo de píxeles.",
    description:
      "Un MMO de granja que corre en el navegador: plantás, juntás recursos, subís habilidades y recorrés un mundo compartido con otros jugadores. Vive en Ronin, donde están su token PIXEL y las tierras, que son NFT. Se puede empezar gratis; tener tierra es opcional.",
    genres: ["Simulación", "Multijugador"],
    url: "https://play.pixels.xyz",
    author: "Pixels",
    chain: "Ronin",
    wallet: "optional",
    spend: "optional",
    assets: ["token", "nft"],
    features: ["Token PIXEL", "Tierras como NFT"],
    cover: { from: "#14532d", to: "#facc15", glyph: "grid" },
  },
  {
    id: "sunflower-land",
    title: "Sunflower Land",
    tagline: "Cultivá, cociná y comerciá en tu propia isla.",
    description:
      "Un juego de granja en pixel art que corre en el navegador: plantás, pescás, cocinás, criás animales y armás coleccionables. Tu isla y tus objetos son NFT en Polygon, y el juego tiene su token, FLOWER. Se empieza gratis con una cuenta de Google o de correo, sin wallet.",
    genres: ["Simulación", "Casual"],
    url: "https://sunflower-land.com/play",
    author: "Thought Farm",
    chain: "Polygon",
    wallet: "none",
    spend: "optional",
    assets: ["nft", "token"],
    features: ["Islas y objetos como NFT", "Token FLOWER"],
    cover: { from: "#166534", to: "#fde047", glyph: "memory" },
  },
  {
    id: "loot-survivor",
    title: "Loot Survivor",
    tagline: "Un roguelike de mazmorras que vive entero on-chain.",
    description:
      "Creás un aventurero con una sola vida y bajás por mazmorras cada vez más difíciles: buscás armas, peleás contra bestias y, casi siempre, morís. Cada acción queda registrada en Starknet, así que la tabla de récords se puede verificar. Se entra con una cuenta de Cartridge, sin instalar una wallet. Hay una mazmorra de práctica gratis; las otras se pagan con tickets.",
    genres: ["RPG", "Estrategia"],
    url: "https://lootsurvivor.io",
    author: "Provable Games",
    chain: "Starknet",
    wallet: "none",
    spend: "optional",
    assets: ["estado-onchain", "token"],
    features: ["Reglas y estado 100% on-chain", "Cuenta de Cartridge con login social", "Token SURVIVOR"],
    cover: { from: "#052e16", to: "#22c55e", glyph: "sword" },
  },
  {
    id: "fren-pet",
    title: "Fren Pet",
    tagline: "Una mascota virtual que vive en Base.",
    description:
      "Adoptás una mascota, le das de comer, la entrenás y cada tanto la mandás a pelear contra las de otros jugadores. Está pensado para sesiones cortas en el celular: se abre como web app, entrás con tu correo y el juego te crea la wallet. Las primeras acciones del día son gratis; para seguir hay que cargar algo de ETH en Base.",
    genres: ["Casual", "Simulación"],
    url: "https://frenpet.xyz",
    author: "Fren Pet",
    chain: "Base",
    wallet: "optional",
    spend: "optional",
    assets: ["token"],
    features: ["Wallet creada con tu correo", "Token FP"],
    cover: { from: "#1e3a8a", to: "#60a5fa", glyph: "shield" },
    orientation: "portrait",
  },
  {
    id: "splinterlands",
    title: "Splinterlands",
    tagline: "Cartas coleccionables con batallas automáticas.",
    description:
      "Armás un equipo con las cartas de tu colección y lo enfrentás al de otro jugador; la batalla se resuelve sola. Las cartas son tuyas: quedan registradas en la blockchain Hive y se pueden comprar, vender o alquilar. Está en línea desde 2018, se juega en el navegador y una cuenta gratis alcanza para batallar.",
    genres: ["Cartas", "Estrategia"],
    url: "https://splinterlands.com",
    author: "Splinterlands",
    chain: "Hive",
    wallet: "optional",
    spend: "optional",
    assets: ["nft", "token"],
    features: ["Cartas como NFT", "Alquiler de cartas", "Token SPS"],
    cover: { from: "#7c2d12", to: "#fb923c", glyph: "cards" },
  },
  {
    id: "gable-guardians",
    title: "Gable Guardians",
    tagline: "Un MMORPG de píxeles que corre en el navegador.",
    description:
      "Creás un personaje sin clases fijas y salís a un mundo compartido: misiones, combate contra criaturas y contra otros jugadores, crafteo y un mercado que arman los propios jugadores. Corre sobre Solana y se juega gratis desde cualquier navegador, sin descargar nada.",
    genres: ["RPG", "Multijugador"],
    url: "https://play.gableguardians.xyz",
    author: "Gable Guardians",
    chain: "Solana",
    wallet: "optional",
    spend: "optional",
    assets: ["token"],
    features: ["Mercado entre jugadores", "Token PUMPVILLE"],
    cover: { from: "#1e1b4b", to: "#c084fc", glyph: "shield" },
  },
];

export const otherEcosystemGames: GameManifest[] = entries.map((e) => ({
  id: e.id,
  title: e.title,
  tagline: e.tagline,
  description: e.description,
  genres: e.genres,
  entry: e.url,
  controls: "Seguí las instrucciones del juego.",
  orientation: e.orientation ?? "any",
  author: { name: e.author },
  license: "Ver el sitio del juego",
  websiteUrl: new URL(e.url).origin,
  origin: "third-party",
  // Todos están en mainnet y sus tokens y NFTs se pueden negociar fuera del
  // juego: la ficha pide confirmar 18+ antes de abrirlos.
  chain: {
    name: e.chain,
    network: "mainnet",
    wallet: e.wallet,
    spend: e.spend,
    assets: e.assets,
    tradable: true,
    features: e.features,
  },
  sdk: false,
  achievements: [],
  cover: e.cover,
  // Siempre en su propio sitio: son apps con activos reales y wallets propias.
  embeddable: false,
}));
