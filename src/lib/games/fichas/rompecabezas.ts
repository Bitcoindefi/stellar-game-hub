import type { CaptureSettings, GameManifest, GameText } from "../types";

// git.tartarus.org responde 403 a los clientes automáticos; el sitio del proyecto es la página pública.
// La URL para clonar (git.tartarus.org/simon/puzzles.git) queda en UPSTREAM.txt.
const UPSTREAM = { repo: "https://www.chiark.greenend.org.uk/~sgtatham/puzzles/", commit: "8291b0109dbc5d67042dea5b280dbb9905466bc1" };

export const game: GameManifest = {
  id: "rompecabezas",
  title: "Rompecabezas de Simon Tatham",
  tagline: "Cuarenta rompecabezas de lógica, sin azar ni trampas.",
  description:
    "La colección clásica de Simon Tatham: Mines, Bridges, Solo y decenas más, cada uno con tableros nuevos generados al momento y siempre con una solución que se saca razonando. Es el build web oficial del proyecto, con un índice del hub para elegir.",
  genres: ["Puzzle"],
  entry: "/games/rompecabezas/index.html",
  controls:
    "Clic o toque en el tablero; algunos usan clic derecho (en el celular, mantené apretado) o el teclado. Las instrucciones de cada uno están abajo del tablero.",
  orientation: "any",
  touch: "partial",
  author: { name: "Simon Tatham", url: "https://www.chiark.greenend.org.uk/~sgtatham/puzzles/" },
  license: "MIT",
  licenseUrl: "https://www.chiark.greenend.org.uk/~sgtatham/puzzles/doc/licence.html",
  websiteUrl: "https://www.chiark.greenend.org.uk/~sgtatham/puzzles/",
  origin: "third-party",
  openSource: {
    holder: "Simon Tatham y colaboradores",
    upstreamUrl: UPSTREAM.repo,
    commit: UPSTREAM.commit,
    codeLicense: "MIT",
    licenseTextUrl: "/games/rompecabezas/LICENCE.txt",
    assetsLicense: "MIT",
    buildScriptsUrl: "/games/rompecabezas/UPSTREAM.txt",
  },
  sdk: false,
  achievements: [],
  cover: { from: "#f4f1ea", to: "#475569", glyph: "grid" },
};

/** Sus textos en inglés. */
export const en: GameText = {
  title: "Simon Tatham's Puzzles",
  holder: "Simon Tatham and contributors",
  tagline: "Forty logic puzzles, no luck and no tricks.",
  description:
    "Simon Tatham's classic collection: Mines, Bridges, Solo and dozens more, each with fresh boards generated on the spot and always a solution you can reason out. It's the project's official web build, with a hub index to pick from.",
  controls:
    "Click or tap the board; some puzzles use right-click (on a phone, press and hold) or the keyboard. Each one has its instructions below the board.",
};

/** Cómo se captura (scripts/capture-screens.ts). */
export const capture: CaptureSettings = {
  steps: [{ click: /^net$/i }, { wait: 5000 }, { shot: true }],
};
