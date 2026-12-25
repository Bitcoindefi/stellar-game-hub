import type { CaptureSettings, GameManifest, GameText } from "../types";

const UPSTREAM = { repo: "https://github.com/doublespeakgames/adarkroom", commit: "1fada4620b6c66bd07bf15a3f1eb8223df8bc1d7" };

export const game: GameManifest = {
  id: "a-dark-room",
  title: "A Dark Room",
  tagline: "Una aventura de texto que empieza con un fuego.",
  description:
    "Te despertás en una habitación oscura y lo único que podés hacer es prender el fuego. De a poco aparece una aldea, después un mundo para explorar y una historia que conviene descubrir sin spoilers. Es una aventura de texto minimalista, mitad juego de gestión y mitad exploración.",
  genres: ["RPG", "Exploración"],
  entry: "/games/a-dark-room/index.html",
  controls: "Mouse o toque en los botones. En el mapa, flechas o WASD para moverte, o deslizá el dedo.",
  orientation: "any",
  touch: "yes",
  author: { name: "Doublespeak Games", url: UPSTREAM.repo },
  license: "MPL-2.0",
  licenseUrl: `${UPSTREAM.repo}/blob/${UPSTREAM.commit}/LICENSE.md`,
  repoUrl: UPSTREAM.repo,
  origin: "third-party",
  openSource: {
    holder: "Doublespeak Games y colaboradores",
    upstreamUrl: UPSTREAM.repo,
    commit: UPSTREAM.commit,
    codeLicense: "MPL-2.0",
    licenseTextUrl: "/games/a-dark-room/LICENSE.txt",
    assetsLicense: "MPL-2.0 (el repositorio no declara otra licencia para imágenes y audio)",
    sourceUrl: `${UPSTREAM.repo}/tree/${UPSTREAM.commit}`,
    buildScriptsUrl: "/games/a-dark-room/UPSTREAM.txt",
  },
  sdk: false,
  achievements: [],
  cover: { from: "#000000", to: "#5c4a2e", glyph: "sword" },
};

/** Sus textos en inglés. */
export const en: GameText = {
  tagline: "A text adventure that starts with a fire.",
  holder: "Doublespeak Games and contributors",
  assetsLicense: "MPL-2.0 (the repository declares no other license for images and audio)",
  description:
    "You wake up in a dark room and all you can do is light the fire. Little by little a village appears, then a world to explore and a story best discovered without spoilers. A minimalist text adventure, half management game and half exploration.",
  controls: "Mouse or tap on the buttons. On the map, arrows or WASD to move, or swipe.",
};

/** Cómo se captura (scripts/capture-screens.ts). */
export const capture: CaptureSettings = {
  // El diálogo de sonido, antes de la primera captura.
  before: [{ click: /^disable audio$/i }, { wait: 1000 }],
  steps: [{ click: /light fire/i }, { wait: 4000 }, { click: /stoke fire/i }, { wait: 6000 }, { shot: true }],
};
