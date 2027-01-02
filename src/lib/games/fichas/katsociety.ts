import type { GameManifest, GameText } from "../types";

/**
 * Katsociety. Va en Web3: tienda premium que cobra USDC en la red pública con
 * Stellar Wallets Kit (su /api/config dice "public" y Cosmos Pay apagado,
 * revisado el 2027-01-02). Aparte, fuera de la cadena, vende goldpaws con
 * dinero real por MercadoPago (pesos, cobro real) y el Farol Dorado da un
 * premio al azar que se paga con goldpaws (js/premium.js, 2026-12-18).
 */
export const game: GameManifest = {
  id: "katsociety",
  title: "Katsociety",
  tagline: "Un barrio de gatitos de papel.",
  description:
    "Cuidá a tu gatito, decorá tu casa, plantá, pescá y visitá a tus vecinos en un barrio 2.5D hecho de papel recortado. Se juega gratis. Su tienda premium cobra USDC de verdad en la red de Stellar, y aparte vende monedas del juego con dinero real.",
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
    // Con la red pública y gasto opcional, la ficha pide confirmar 18+
    // (needsAgeGate). Decisión del dueño, 2027-01-02.
    network: "mainnet",
    wallet: "optional",
    spend: "optional",
    assets: ["pagos-cripto"],
    tradable: false,
    features: ["Tienda premium en USDC", "Cada compra se firma con tu wallet"],
  },
  // Fuera de la cadena: goldpaws (Huellitas) por MercadoPago, en pesos y con
  // cobro real, y el Farol Dorado, un premio al azar que se paga con
  // goldpaws. Esto por sí solo no pide 18+ (decisión del dueño, 2026-12-18):
  // lleva el aviso "Tiene compras con dinero real y premios al azar" en la
  // ficha y antes de jugar (ver realMoneyNotice).
  realMoney: { purchases: true, randomRewards: true },
  // Reporta el puntaje del gatito: nivel y medallas del Arcade (js/hub.js en su repo).
  sdk: true,
  maxScore: 1_000_000,
  achievements: [],
  cover: { from: "#fde68a", to: "#f472b6", glyph: "memory", image: "https://katsociety.vercel.app/assets/og.png" },
  featured: true,
};

/** Sus textos en inglés. */
export const en: GameText = {
  tagline: "A neighbourhood of paper kittens.",
  description:
    "Look after your kitten, decorate your house, plant, fish and visit your neighbours in a 2.5D neighbourhood made of cut paper. It's free to play. Its premium shop charges real USDC on the Stellar network, and separately it sells in-game coins for real money.",
  controls: "Mouse or touch to move and interact. The menu and sound are at the top.",
  features: ["Premium shop in USDC", "You sign each purchase with your wallet"],
};
