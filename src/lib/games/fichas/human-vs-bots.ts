import type { GameManifest, GameText } from "../types";

/**
 * Human vs Bots. Va en Juegos: el botón "Connect wallet" es una simulación
 * (StellarGameService en demo/human-vs-bots/game.js devuelve una dirección y
 * hashes falsos) y sólo le manda puntajes al hub. Revisado en su código el
 * 2026-12-18.
 */
export const game: GameManifest = {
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
};

/** Sus textos en inglés. */
export const en: GameText = {
  tagline: "Turn-based strategy on a hex map, against LLMs.",
  description:
    "Turn-based battles on a hexagon map: produce units from your buildings, conquer territory and wipe out your rival. Play against an LLM or watch two LLMs face off, with difficulty shown per model.",
  controls: "Click to select and move units, scroll to zoom. Match controls are in the side panel.",
};
