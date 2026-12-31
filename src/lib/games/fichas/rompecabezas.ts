import type { CaptureSettings, GameManifest, GameText } from "../types";

// git.tartarus.org responde 403 a los clientes automáticos; el sitio del proyecto es la página pública.
// La URL para clonar (git.tartarus.org/simon/puzzles.git) queda en UPSTREAM.txt.
const UPSTREAM = { repo: "https://www.chiark.greenend.org.uk/~sgtatham/puzzles/", commit: "8291b0109dbc5d67042dea5b280dbb9905466bc1" };

export const game: GameManifest = {
  id: "rompecabezas",
  title: "Rompecabezas de Simon Tatham",
  tagline: "Cuarenta rompecabezas de lógica, sin azar ni trampas.",
  description:
    "La colección clásica de Simon Tatham: Mines, Bridges, Solo y decenas más, cada uno con tableros nuevos generados al momento y siempre con una solución que se saca razonando. La partida se guarda sola, así que podés dejarla y seguir después. Es el build web oficial del proyecto, con la pantalla y las reglas en español que le sumó el hub.",
  genres: ["Puzzle"],
  entry: "/games/rompecabezas/index.html",
  controls:
    "Tocá o hacé clic en el tablero. Los botones de abajo cambian lo que hace cada toque; también sirve el toque largo, o el clic derecho en la compu. En Reglas está cómo se juega cada uno.",
  orientation: "any",
  touch: "yes",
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
    "Simon Tatham's classic collection: Mines, Bridges, Solo and dozens more, each with fresh boards generated on the spot and always a solution you can reason out. Your board saves itself, so you can leave it and come back. It's the project's official web build, on a screen the hub made for phones too.",
  controls:
    "Tap or click the board. The buttons below change what each tap does; press and hold works too, or right-click on a computer. Rules tells you how each one is played.",
};

/** Cómo se captura (scripts/capture-screens.ts). */
export const capture: CaptureSettings = {
  steps: [{ click: /^(red|net)\s/i }, { wait: 2500 }, { shot: true }, { click: /^‹/ }, { wait: 1000 }, { click: /^(sudoku|solo)\s/i }, { wait: 2500 }, { shot: true }],
};
