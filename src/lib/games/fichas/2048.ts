import type { CaptureSettings, GameManifest, GameText } from "../types";

const UPSTREAM = { repo: "https://github.com/gabrielecirulli/2048", commit: "478b6ec346e3787f589e4af751378d06ded4cbbc" };

export const game: GameManifest = {
  id: "2048",
  title: "2048",
  tagline: "Juntá fichas iguales hasta llegar a 2048.",
  description:
    "Deslizá todas las fichas del tablero hacia un lado: cuando dos con el mismo número se tocan, se suman en una sola. Cada jugada suma una ficha nueva, así que el tablero se llena rápido. El clásico de Gabriele Cirulli, con su código original.",
  genres: ["Puzzle", "Casual"],
  entry: "/games/2048/index.html",
  controls: "Flechas del teclado para mover las fichas. En el celular, deslizá el dedo sobre el tablero.",
  orientation: "any",
  touch: "yes",
  author: { name: "Gabriele Cirulli", url: "https://github.com/gabrielecirulli" },
  license: "MIT",
  licenseUrl: `${UPSTREAM.repo}/blob/${UPSTREAM.commit}/LICENSE.txt`,
  repoUrl: UPSTREAM.repo,
  origin: "third-party",
  openSource: {
    holder: "Gabriele Cirulli",
    upstreamUrl: UPSTREAM.repo,
    commit: UPSTREAM.commit,
    codeLicense: "MIT",
    licenseTextUrl: "/games/2048/LICENSE.txt",
    assetsLicense: "MIT (la fuente Clear Sans es de Intel, Apache-2.0)",
    buildScriptsUrl: "/games/2048/UPSTREAM.txt",
  },
  sdk: false,
  achievements: [],
  cover: { from: "#faf8ef", to: "#edc22e", glyph: "grid" },
};

/** Sus textos en inglés. */
export const en: GameText = {
  tagline: "Merge matching tiles until you reach 2048.",
  assetsLicense: "MIT (the Clear Sans font is by Intel, Apache-2.0)",
  description:
    "Slide every tile on the board to one side: when two tiles with the same number touch, they merge into one. Every move adds a new tile, so the board fills up fast. Gabriele Cirulli's classic, with its original code.",
  controls: "Arrow keys to move the tiles. On a phone, swipe on the board.",
};

/** Cómo se captura (scripts/capture-screens.ts). */
export const capture: CaptureSettings = {
  steps: [
    { press: "ArrowUp" },
    { press: "ArrowLeft" },
    { press: "ArrowDown" },
    { press: "ArrowRight" },
    { press: "ArrowUp" },
    { press: "ArrowLeft" },
    { wait: 800 },
    { shot: true },
  ],
};
