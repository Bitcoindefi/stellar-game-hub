import type { Locale } from "@/lib/i18n/config";
import { DEV_GAMES_EN } from "./dev-games";
import { OPEN_SOURCE_EN } from "./open-source";
import { PORTS_EN } from "./ports";
import type { GameManifest } from "./types";

/**
 * El catálogo se escribe en español (catalog.ts, ecosystem.ts). Acá vive su
 * versión en inglés: los textos de cada juego por id, y los nombres de género,
 * licencia y origen. `localize(game, lang)` devuelve el manifiesto listo para
 * mostrar en ese idioma.
 *
 * Al sumar un juego, sumá su entrada en `EN`: un test falla si falta.
 */

type GameText = {
  /** Sólo si el título en español no sirve en inglés. El id no cambia. */
  title?: string;
  tagline: string;
  description: string;
  /** Sólo si el juego tiene controles propios; si no, va el texto por defecto. */
  controls?: string;
  /** En el mismo orden que `chain.features` del manifiesto. */
  features?: string[];
  /** Por id de logro, para los juegos que los declaran. */
  achievements?: Record<string, { title: string; description: string }>;
  /** El nombre del autor, si en español lleva palabras ("A, B y C"). */
  authorName?: string;
  /** Los campos de `openSource` que en español llevan palabras. */
  holder?: string;
  assetsLicense?: string;
  codeLicenseNote?: string;
};

/** Los géneros son claves internas en español; esto es cómo se muestran en inglés. */
const GENRES_EN: Record<string, string> = {
  Arcade: "Arcade",
  Casual: "Casual",
  Cartas: "Cards",
  Coleccionables: "Collectibles",
  Educativo: "Educational",
  Estrategia: "Strategy",
  Exploración: "Exploration",
  Multijugador: "Multiplayer",
  Peleas: "Fighting",
  Plataformas: "Platformer",
  Puzzle: "Puzzle",
  RPG: "RPG",
  Shooter: "Shooter",
  Simulación: "Simulation",
  ZK: "ZK",
};

/** La lista cerrada de géneros: un juego sólo puede usar estos. */
export const GENRES = Object.keys(GENRES_EN);

const LICENSES_EN: Record<string, string> = {
  "Ver repo": "See repo",
  "Sin licencia publicada": "No published license",
  Propietaria: "Proprietary",
  "Código privado": "Private code",
  "Licencia propia (ver repo)": "Custom license (see repo)",
  "Ver el sitio del juego": "See the game's website",
  "Dominio público": "Public domain",
  "GPL-3.0 (original: GPL-2.0-or-later)": "GPL-3.0 (upstream GPL-2.0-or-later)",
};

const SOURCES_EN: Record<string, string> = {
  "Directorio del ecosistema Stellar": "Stellar ecosystem directory",
  "Aleph Hackathon 2026, track Pears": "Aleph Hackathon 2026, Pears track",
};

const PLACES_EN: Record<string, string> = {
  "1er puesto": "1st place",
  "2do puesto": "2nd place",
  "3er puesto": "3rd place",
  "4to puesto": "4th place",
  "5to puesto": "5th place",
};

const DEFAULT_CONTROLS_ES = "Seguí las instrucciones del juego.";
const DEFAULT_CONTROLS_EN = "Follow the in-game instructions.";

const CATALOG_EN: Record<string, GameText> = {
  runa: {
    tagline: "The terminal RPG that became a 3D world.",
    description:
      "It started as an ASCII RPG where you don't control your character: you write the rules it follows. Today the hero, the Colossus and the kingdom are 3D models generated with Tripo, and the world syncs peer to peer while you play. Link your Stellar wallet for PvP and join the public room with up to 8 players.",
    controls:
      "WASD to move, Shift to run, E to talk or challenge, I for inventory, F to attack the Colossus, V for wallet and PvP, Tab for the text screen.",
    features: ["Stellar wallet for PvP", "Peer-to-peer world"],
  },
  "human-vs-bots": {
    tagline: "Turn-based strategy on a hex map, against LLMs.",
    description:
      "Turn-based battles on a hexagon map: produce units from your buildings, conquer territory and wipe out your rival. Play against an LLM or watch two LLMs face off, with difficulty shown per model.",
    controls: "Click to select and move units, scroll to zoom. Match controls are in the side panel.",
  },
  katsociety: {
    tagline: "A neighbourhood of paper kittens.",
    description:
      "Look after your kitten, decorate your house, plant, fish and visit your neighbours in a 2.5D neighbourhood made of cut paper. It has a premium shop: on-chain it charges testnet USDC or XLM, with Cosmos Pay payments, and separately it sells in-game coins for real money.",
    controls: "Mouse or touch to move and interact. The menu and sound are at the top.",
    features: ["Premium shop in testnet USDC and XLM", "Cosmos Pay payments"],
  },
  "space-tokens": {
    tagline: "Explore real NASA exoplanets and make contact with alien civilizations.",
    description:
      "3D space exploration: you pilot your ship and go down without a cut from the galaxy map to flying low over each planet. You fly over living worlds, lava, ice and gas giants with storms; you lift animals and plants with the beam, carry them in the hold and deliver or sell them in the villages that give you errands. The stars and planets are the real ones from Kepler and TESS: scan them to find out what NASA says about each one. The map holds made-up civilizations with disputed borders: take on their ambassadors' errands, seal pacts and broker truces. Near the borders there can be short corsair raids: you're always warned before the jump and you can turn them off. The planets' data is NASA's real data; the civilizations and the life on each world are fiction. It began as the demo for the talk \"From idea to MVP with AI\" and is a remake of the NASA Space Apps project.",
    controls:
      "WASD or arrows to fly and Shift for boost. The wheel, the + and - keys or two fingers zoom in and out: from the galaxy map to the system, to orbit and to low flight. Over a planet, hold Space to use the chosen tool: 1 is the beam and 2 the scanner. M opens the map, C centers the ship and N mutes. On the map, tap a star to see it and again to jump. If there are corsairs, Space or click fires. On a phone everything is in the cockpit: the + and - buttons zoom in and out and the big button uses the tool.",
    achievements: {
      firstConfirmed: { title: "First confirmed planet", description: "You scanned your first confirmed planet." },
      firstRescue: { title: "First contact", description: "You opened diplomatic relations with a civilization." },
      fiveTokens: { title: "Collector", description: "You gathered 5 discovery tokens." },
      allFp: { title: "False-positive hunter", description: "You checked every false positive on the map." },
      firstCatalog: { title: "Cartographer", description: "You catalogued a whole system." },
      firstColony: { title: "First colony", description: "You founded a colony." },
    },
  },
  chickenz: {
    tagline: "Competitive real-time platformer, with results proven in ZK.",
    description:
      "Real-time 2D platformer matches against another player. Each match result is proven with RISC Zero and settled in a Soroban contract, so nobody can make up a win. First place at Stellar Hacks: ZK Gaming.",
    features: ["RISC Zero proofs", "Results on Soroban"],
  },
  "xray-games": {
    tagline: "An arcade where your skill is proven on-chain.",
    description:
      "Arcade games with deterministic replays: your run is re-executed, proven with ZK, and the score is recorded on Stellar. The leaderboard can't be cheated. Second place at Stellar Hacks: ZK Gaming.",
    features: ["Deterministic replays", "ZK-proven scores"],
  },
  "stellar-poker": {
    tagline: "Texas Hold'em with truly private cards.",
    description:
      "Cards are shuffled across several parties and every hand is proven with ZK: nobody, not even the server, sees your cards. Played with testnet chips. Third place at Stellar Hacks: ZK Gaming.",
    features: ["Multi-party shuffle", "ZK-proven hands"],
  },
  "cosmic-coder": {
    tagline: "Survival shooter with a Groth16-proven ranking.",
    description:
      "Survive waves in an arcade shooter. Ranked runs are proven with Groth16 and go into an on-chain leaderboard. Connect your wallet from the title screen. Fourth place at Stellar Hacks: ZK Gaming.",
    features: ["Groth16 proofs", "On-chain ranking"],
  },
  zkarcade: {
    tagline: "Wordchain and Battleship with ZK proofs.",
    description:
      "An arcade with two games: Wordchain, about chaining words, and Battleship with hidden boards verified in zero knowledge. Fifth place at Stellar Hacks: ZK Gaming.",
    features: ["Hidden boards with ZK"],
  },
  kalien: {
    tagline: "Deterministic Asteroids that mints KALIEN.",
    description:
      "A classic Asteroids with deterministic physics. Your score is proven with RISC Zero and mints KALIEN tokens on-chain. You sign in with a passkey, no extension to install.",
    features: ["Passkey smart account", "RISC Zero proofs", "KALIEN token"],
  },
  cyberbrawl: {
    tagline: "Litemint's on-chain card game.",
    description:
      "A collectible card game with real-time duels and tournaments. The cards are assets on Stellar mainnet: they're yours and you can trade them.",
    features: ["Cards as Stellar assets", "Tournaments"],
  },
  splicers: {
    tagline: "Create NFT monsters and make them fight.",
    description:
      "Combine DNA to create NFT monsters generated with verifiable on-chain randomness, then take them into battle. First place at the Scaffold Stellar Hackathon.",
    features: ["NFTs on Soroban", "Verifiable randomness"],
  },
  "kale-grab-rush": {
    tagline: "Grab all the KALE you can before time runs out.",
    description:
      "A race-against-the-clock arcade themed around KALE, Stellar's proof-of-teamwork token. Fourth place at Stellar Hacks: KALE x Reflector.",
    features: ["KALE token"],
  },
  "zk-mastermind": {
    tagline: "Crack the code: every answer is proven with ZK.",
    description:
      "The classic game of guessing the secret code. The codemaker commits to a hash and proves every answer with ZK, so they can't change the code mid-game. Built with Stellar Game Studio.",
    features: ["Stellar Game Studio", "ZK-proven answers"],
  },
  "lantern-chess": {
    tagline: "Chess with fog of war.",
    description:
      "Chess with fog of war: you don't see your opponent's whole board. Made for Stellar Hacks: ZK Gaming, where zero knowledge is part of the mechanic.",
    features: ["Fog of war with ZK"],
  },
  "zk-seep": {
    tagline: "The Indian card game Seep, with Noir proofs.",
    description: "Seep, the classic card game from India, with hidden hands and every move proven with Noir.",
    features: ["Noir proofs"],
  },
  "zk-uno": {
    tagline: "Color cards with truly hidden hands.",
    description:
      "The game of discarding cards by color and number, with hidden hands: every play is proven without revealing the rest of your cards.",
    features: ["Hidden hands with ZK"],
  },
  "zk-scotland-yard": {
    tagline: "Hide or hunt: the fugitive's position is secret.",
    description:
      "A chase board game: one player hides and the rest hunt. The fugitive's position stays hidden and every move is proven with ZK.",
    features: ["Hidden positions with ZK"],
  },
  "veilstar-brawl": {
    tagline: "Fights where your 10-move plan is secret.",
    description:
      "A fighting game where you build a 10-move plan your opponent can't see, protected by ZK proofs. Sign in with a wallet or a passkey.",
    features: ["Hidden plans with ZK", "Passkey or wallet"],
  },
  zkombat: {
    tagline: "1v1 fighting with ZK anti-cheat.",
    description: "A one-on-one fighting game where zero-knowledge proofs catch tampered matches.",
    features: ["ZK anti-cheat"],
  },
  "alpha-duel": {
    tagline: "A word-guessing duel.",
    description: "A multiplayer word-guessing duel, made for Stellar Hacks: ZK Gaming.",
    features: ["ZK proofs"],
  },
  "battle-zero": {
    tagline: "Battleship with boards nobody can peek at.",
    description: "The Battleship you know, with your board hidden and every shot answered with a ZK proof.",
    features: ["Hidden boards with ZK"],
  },
  "zk-throne": {
    tagline: "Multiplayer with ZK anti-cheat.",
    description: "A multiplayer game with anti-cheat built on zero-knowledge proofs, made for Stellar Hacks: ZK Gaming.",
    features: ["ZK anti-cheat"],
  },
  "stellar-explorer": {
    tagline: "Space exploration with zero knowledge.",
    description: "A space exploration game with zero-knowledge proofs, made for Stellar Hacks: ZK Gaming.",
    features: ["ZK proofs"],
  },
  "case-closed": {
    tagline: "A detective mystery with zero knowledge.",
    description:
      "Solve a criminal case in a mystery built on zero-knowledge proofs. Made with Stellar Game Studio for Stellar Hacks: ZK Gaming.",
    features: ["Stellar Game Studio", "ZK proofs"],
  },
  zkpoker: {
    tagline: "Poker without a trusted dealer.",
    description:
      "Player-versus-player poker with no central dealer: the shuffle and the hands are verified with ZK proofs. Built with Stellar Game Studio.",
    features: ["Stellar Game Studio", "Verifiable shuffle"],
  },
  "zero-trust": {
    tagline: "Cybersecurity: attack and defend with bots.",
    description: "A cybersecurity game of attacking and defending with bots, made for Stellar Hacks: ZK Gaming.",
    features: ["ZK proofs"],
  },
  pixels: {
    tagline: "Farming and social life in a pixel world.",
    description:
      "A farming MMO that runs in the browser: you plant, gather resources, level up skills and roam a world shared with other players. It lives on Ronin, home to its PIXEL token and its land, which are NFTs. You can start for free; owning land is optional.",
    features: ["PIXEL token", "Land as NFTs"],
  },
  "sunflower-land": {
    tagline: "Farm, cook and trade on your own island.",
    description:
      "A pixel-art farming game that runs in the browser: you plant, fish, cook, raise animals and craft collectibles. Your island and your items are NFTs on Polygon, and the game has its own token, FLOWER. You start for free with a Google or email account, no wallet needed.",
    features: ["Islands and items as NFTs", "FLOWER token"],
  },
  "loot-survivor": {
    tagline: "A dungeon roguelike that lives fully on-chain.",
    description:
      "You create an adventurer with a single life and descend through dungeons that keep getting harder: you find weapons, fight beasts and, almost always, die. Every action is recorded on Starknet, so the leaderboard can be verified. You sign in with a Cartridge account, no wallet to install. There is a free practice dungeon; the others are paid for with tickets.",
    features: ["Rules and state 100% on-chain", "Cartridge account with social login", "SURVIVOR token"],
  },
  "fren-pet": {
    tagline: "A virtual pet that lives on Base.",
    description:
      "You adopt a pet, feed it, train it and every so often send it to fight other players' pets. It's built for short sessions on your phone: it opens as a web app, you sign in with your email and the game creates the wallet for you. The first actions of the day are free; to keep going you need to load some ETH on Base.",
    features: ["Wallet created from your email", "FP token"],
  },
  splinterlands: {
    tagline: "Collectible cards with automatic battles.",
    description:
      "You build a team from the cards in your collection and pit it against another player's; the battle plays out on its own. The cards are yours: they're recorded on the Hive blockchain and can be bought, sold or rented. It has been online since 2018, plays in the browser, and a free account is enough to battle.",
    features: ["Cards as NFTs", "Card rentals", "SPS token"],
  },
  "gable-guardians": {
    tagline: "A pixel MMORPG that runs in the browser.",
    description:
      "You create a character with no fixed classes and head out into a shared world: quests, combat against creatures and against other players, crafting and a market run by the players themselves. It runs on Solana and is free to play from any browser, nothing to download.",
    features: ["Player-run market", "PUMPVILLE token"],
  },
};

/** Cómo se muestra un género en un idioma. La clave interna no cambia. */
export function genreLabel(genre: string, lang: Locale) {
  return lang === "en" ? (GENRES_EN[genre] ?? genre) : genre;
}

function sourceEn(source: string) {
  if (SOURCES_EN[source]) return SOURCES_EN[source];
  return Object.entries(PLACES_EN).reduce((text, [es, en]) => text.replace(es, en), source);
}

const cache = new Map<string, GameManifest>();

/**
 * El manifiesto con sus textos en el idioma pedido. `genres` sigue con las
 * claves internas (se usan para filtrar); para mostrarlas, `genreLabel`.
 */
/** Los textos en inglés por id. Los juegos de prueba suman los suyos sólo cuando existen. */
export const EN: Record<string, GameText> = { ...CATALOG_EN, ...OPEN_SOURCE_EN, ...PORTS_EN, ...DEV_GAMES_EN };

export function localize(game: GameManifest, lang: Locale): GameManifest {
  if (lang === "es") return game;
  const hit = cache.get(game.id);
  if (hit && hit.entry === game.entry) return hit;

  const text = EN[game.id];
  const localized: GameManifest = {
    ...game,
    title: text?.title ?? game.title,
    author: game.author && text?.authorName ? { ...game.author, name: text.authorName } : game.author,
    openSource: game.openSource && {
      ...game.openSource,
      holder: text?.holder ?? game.openSource.holder,
      codeLicense: LICENSES_EN[game.openSource.codeLicense] ?? game.openSource.codeLicense,
      assetsLicense: text?.assetsLicense ?? game.openSource.assetsLicense,
      codeLicenseNote: text?.codeLicenseNote ?? game.openSource.codeLicenseNote,
    },
    tagline: text?.tagline ?? game.tagline,
    description: text?.description ?? game.description,
    controls: text?.controls ?? (game.controls === DEFAULT_CONTROLS_ES ? DEFAULT_CONTROLS_EN : game.controls),
    license: LICENSES_EN[game.license] ?? game.license,
    source: game.source ? sourceEn(game.source) : undefined,
    chain: game.chain && {
      ...game.chain,
      features: game.chain.features.map((feature, i) => text?.features?.[i] ?? feature),
    },
    achievements: game.achievements.map((a) => ({ ...a, ...text?.achievements?.[a.id] })),
  };
  cache.set(game.id, localized);
  return localized;
}
