import type { GameManifest, GameText } from "../types";

const UPSTREAM = { repo: "https://github.com/pmotschmann/Evolve", commit: "3436358dcd03d9f9e071d51ea071e0a78c0322e4" };

export const game: GameManifest = {
  id: "evolve",
  title: "Evolve",
  tagline: "De la sopa primordial a un imperio espacial.",
  description:
    "Un juego incremental largo: arrancás como una célula, evolucionás hasta tener una especie y después manejás una civilización entera, con trabajos, edificios, investigación, comercio y guerras, hasta salir al espacio. Mezcla clicker e idle con mucha microgestión.",
  genres: ["Estrategia", "Simulación"],
  entry: "/games/evolve/index.html",
  controls: "Mouse o toque en los botones y las pestañas. Pasá el mouse por encima de algo para ver qué hace.",
  orientation: "any",
  touch: "partial",
  author: { name: "pmotschmann", url: "https://github.com/pmotschmann" },
  license: "MPL-2.0",
  licenseUrl: `${UPSTREAM.repo}/blob/${UPSTREAM.commit}/LICENSE`,
  repoUrl: UPSTREAM.repo,
  origin: "third-party",
  openSource: {
    holder: "pmotschmann y colaboradores de Evolve",
    upstreamUrl: UPSTREAM.repo,
    commit: UPSTREAM.commit,
    codeLicense: "MPL-2.0",
    licenseTextUrl: "/games/evolve/LICENSE.txt",
    assetsLicense: "MPL-2.0 (Weather Icons: SIL OFL 1.1 y MIT)",
    sourceUrl: `${UPSTREAM.repo}/tree/${UPSTREAM.commit}`,
    buildScriptsUrl: "/games/evolve/UPSTREAM.txt",
  },
  sdk: false,
  achievements: [],
  cover: { from: "#0f172a", to: "#16a34a", glyph: "grid" },
};

/** Sus textos en inglés. */
export const en: GameText = {
  tagline: "From primordial soup to a space empire.",
  holder: "pmotschmann and the Evolve contributors",
  assetsLicense: "MPL-2.0 (Weather Icons: SIL OFL 1.1 and MIT)",
  description:
    "A long incremental game: you start as a cell, evolve into a species and then run a whole civilization, with jobs, buildings, research, trade and wars, until you reach space. It mixes clicker and idle with lots of micromanagement.",
  controls: "Mouse or tap on the buttons and tabs. Hover over something to see what it does.",
};
