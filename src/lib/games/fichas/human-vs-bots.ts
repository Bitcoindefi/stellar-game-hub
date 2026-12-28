import type { CaptureSettings, GameManifest, GameText } from "../types";

/**
 * Human vs Bots. Va en Juegos: el botón "Connect wallet" es una simulación
 * (StellarGameService en demo/human-vs-bots/game.js devuelve una dirección y
 * hashes falsos) y sólo le manda puntajes al hub. Revisado en su código el
 * 2026-12-18.
 */
export const game: GameManifest = {
  id: "human-vs-bots",
  title: "Human vs Bots",
  tagline: "Guiá a tu gente por una isla y ganale a una máquina que también juega.",
  description:
    "Estrategia por turnos en una isla que se va descubriendo. Tocás a alguien, tocás adónde va, cerca o lejos, y sigue solo hasta llegar. Fundás ciudades, investigás, peleás y sitiás las del rival. En el camino hay manadas para cazar o amansar, y ermitañas, talleres y ruinas donde elegís cómo tratar a quien encontrás. Dibujás caminos con el dedo, plantás carteles y les ponés nombre a los lugares. Cada persona, cada edificio y cada máquina tiene una cara que se mueve y dice cómo está. Elegís entre cuatro rivales con su manera de jugar y ganás por conquista, por ciencia o por puntaje. O jugás en Mundo, sin rival y sin final, con ideas que te propone tu gente. La partida se guarda sola. Si querés, podés conectar un modelo de lenguaje como rival o mirar a dos máquinas enfrentarse.",
  genres: ["Estrategia", "Multijugador"],
  entry: "https://human-vs-bots.vercel.app/demo/human-vs-bots/",
  takesLang: true,
  controls:
    "Clic o toque en una unidad y después en el destino. G elige adónde ir, X explora, Espacio pasa a la siguiente unidad, Enter termina el turno y Escape suelta. Rueda o dos dedos para acercar.",
  orientation: "any",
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
  cover: { from: "#15191c", to: "#e8c766", glyph: "shield" },
  featured: true,
};

/** Sus textos en inglés. */
export const en: GameText = {
  tagline: "Lead your people across an island and beat a machine that plays too.",
  description:
    "Turn-based strategy on an island you uncover as you go. Tap somebody, tap where to go, near or far, and they keep walking until they arrive. Found cities, research, fight and lay siege to your rival's. Along the way there are herds to hunt or tame, and hermits, workshops and ruins where you choose how to deal with whoever you find. Draw roads with a finger, plant signs and name the places. Every person, building and machine has a face that moves and tells you how it is doing. Pick one of four rivals, each with its own way of playing, and win by conquest, by science or on points. Or play World, with no rival and no end, and ideas from your own people. The game saves itself. You can also plug in a language model as your rival, or watch two machines face off.",
  controls:
    "Click or tap a unit, then its destination. G picks a place to go, X explores, Space goes to the next unit, Enter ends the turn and Escape lets go. Wheel or two fingers to zoom.",
};

/** El afiche es la portada; después, alguien elegido en el primer turno y el mapa unos turnos más tarde. */
export const capture: CaptureSettings = {
  steps: [
    { click: /^(jugar|play)$/i },
    { wait: 10_000 },
    { press: "Space" },
    { wait: 2500 },
    { shot: true },
    { press: "x" },
    { wait: 3000 },
    ...Array.from({ length: 6 }, () => [{ press: "Space" }, { wait: 900 }, { press: "x" }, { wait: 2500 }, { press: "Escape" }, { press: "Enter" }, { wait: 7000 }]).flat(),
    { press: "Space" },
    { wait: 2500 },
    { shot: true },
  ],
};
