import type { CaptureSettings, GameManifest, GameText } from "../types";

/**
 * Runa. Va en Web3: el build web trae Freighter y llama a un contrato de
 * duelos en testnet que cobra la apuesta en un token (lib/stellar-testnet.json
 * y contracts/duel-arena en su repo). Revisado en su código el 2026-12-18.
 */
export const game: GameManifest = {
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
};

/** Sus textos en inglés. */
export const en: GameText = {
  tagline: "The terminal RPG that became a 3D world.",
  description:
    "It started as an ASCII RPG where you don't control your character: you write the rules it follows. Today the hero, the Colossus and the kingdom are 3D models generated with Tripo, and the world syncs peer to peer while you play. Link your Stellar wallet for PvP and join the public room with up to 8 players.",
  controls:
    "WASD to move, Shift to run, E to talk or challenge, I for inventory, F to attack the Colossus, V for wallet and PvP, Tab for the text screen.",
  features: ["Stellar wallet for PvP", "Peer-to-peer world"],
};

// El menú de Runa se dibuja en un canvas: no hay texto que buscar.
export const capture: CaptureSettings = {
  steps: [{ clickAt: [0.23, 0.6] }, { wait: 20000 }, { shot: true }, { hold: ["w", 2500] }, { wait: 1500 }, { shot: true }],
};
