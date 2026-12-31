import type { CaptureSettings, GameManifest, GameText } from "../types";

const UPSTREAM = { repo: "https://github.com/kenrick95/c4", commit: "a572b2af70bd8e0ef4568a6fc688dde2a2d8d131" };

/**
 * c4 va como "Cuatro en línea" (el nombre original es una marca). La pantalla es
 * del hub (ports/web-imports/extra/cuatro-en-linea): del original queda cómo
 * piensa la máquina.
 */
export const game: GameManifest = {
  id: "cuatro-en-linea",
  title: "Cuatro en línea",
  tagline: "Soltá fichas y alineá cuatro antes que el otro.",
  description:
    "El clásico de dos jugadores: por turnos, cada uno suelta una ficha en una de las siete columnas y la ficha cae hasta el fondo. Gana el primero que alinea cuatro en horizontal, vertical o diagonal. Jugá contra la máquina, en tres niveles, o con otra persona en el mismo dispositivo.",
  genres: ["Estrategia", "Casual"],
  entry: "/games/cuatro-en-linea/index.html",
  controls: "Clic o toque en una columna para soltar la ficha. Con teclado, las teclas 1 a 7.",
  orientation: "any",
  touch: "yes",
  author: { name: "Kenrick", url: UPSTREAM.repo },
  license: "MIT",
  licenseUrl: `${UPSTREAM.repo}/blob/${UPSTREAM.commit}/LICENSE`,
  repoUrl: UPSTREAM.repo,
  origin: "third-party",
  openSource: {
    holder: "Kenrick",
    upstreamUrl: UPSTREAM.repo,
    commit: UPSTREAM.commit,
    codeLicense: "MIT",
    licenseTextUrl: "/games/cuatro-en-linea/LICENSE.txt",
    assetsLicense: "MIT",
    buildScriptsUrl: "/games/cuatro-en-linea/UPSTREAM.txt",
  },
  sdk: false,
  achievements: [],
  cover: { from: "#1e3a8a", to: "#facc15", glyph: "grid" },
};

/** Sus textos en inglés. */
export const en: GameText = {
  title: "Four in a Row",
  tagline: "Drop discs and line up four before your rival.",
  description:
    "The two-player classic: taking turns, each player drops a disc into one of seven columns and it falls to the bottom. The first to line up four horizontally, vertically or diagonally wins. Play against the machine, at three levels, or with someone else on the same device.",
  controls: "Click or tap a column to drop your disc. With a keyboard, keys 1 to 7.",
};

/** Cómo se captura (scripts/capture-screens.ts). */
export const capture: CaptureSettings = {
  steps: [
    { press: "4" },
    { wait: 2500 },
    { press: "3" },
    { wait: 2500 },
    { press: "5" },
    { wait: 2500 },
    { shot: true },
  ],
};
