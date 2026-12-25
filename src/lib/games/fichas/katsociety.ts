import type { GameManifest, GameText } from "../types";

/**
 * Katsociety. Va en Web3: tienda premium que cobra XLM con Stellar Wallets
 * Kit; su /api/config dice testnet. Aparte, fuera de la cadena, vende goldpaws
 * con dinero real por MercadoPago (pesos, cobro real) y el Farol Dorado da un
 * premio al azar que se paga con goldpaws (js/premium.js). Revisado en su
 * código el 2026-12-18.
 */
export const game: GameManifest = {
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
};

/** Sus textos en inglés. */
export const en: GameText = {
  tagline: "A neighbourhood of paper kittens.",
  description:
    "Look after your kitten, decorate your house, plant, fish and visit your neighbours in a 2.5D neighbourhood made of cut paper. It has a premium shop: on-chain it charges testnet USDC or XLM, with Cosmos Pay payments, and separately it sells in-game coins for real money.",
  controls: "Mouse or touch to move and interact. The menu and sound are at the top.",
  features: ["Premium shop in testnet USDC and XLM", "Cosmos Pay payments"],
};
