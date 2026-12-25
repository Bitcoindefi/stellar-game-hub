import type { CaptureSettings, GameManifest, GameText } from "../types";

const UPSTREAM = { repo: "https://github.com/particle-clicker/particle-clicker", commit: "d6762d54eced10cca613262072fe5b44d157aa38" };

/**
 * Particle Clicker va sin marcas del CERN ni las figuras de publicaciones
 * científicas, que no tienen una licencia clara.
 */
export const game: GameManifest = {
  id: "particle-clicker",
  title: "Particle Clicker",
  tagline: "Un clicker por la historia de la física de partículas.",
  description:
    "Hacé clic en el detector para juntar datos, investigá los descubrimientos que armaron la física de partículas moderna, contratá gente y comprá mejoras. Cada descubrimiento trae una explicación corta de qué es y cómo se encontró. Lo hicieron Igor Babuschkin, Kevin Dungs, Tadej Novak y Gabor Biro en una hackatón de 2014.",
  genres: ["Simulación", "Educativo"],
  entry: "/games/particle-clicker/index.html",
  controls: "Clic o toque en el detector para juntar datos; las mejoras y la investigación están en los paneles.",
  orientation: "any",
  touch: "yes",
  author: { name: "Igor Babuschkin, Kevin Dungs, Tadej Novak y Gabor Biro", url: UPSTREAM.repo },
  license: "MIT",
  licenseUrl: `${UPSTREAM.repo}/blob/${UPSTREAM.commit}/LICENSE`,
  repoUrl: UPSTREAM.repo,
  origin: "third-party",
  openSource: {
    holder: "Igor Babuschkin, Kevin Dungs, Tadej Novak y Gabor Biro",
    upstreamUrl: UPSTREAM.repo,
    commit: UPSTREAM.commit,
    codeLicense: "MIT",
    licenseTextUrl: "/games/particle-clicker/LICENSE.txt",
    assetsLicense: "MIT (sin las figuras de publicaciones científicas del original)",
    buildScriptsUrl: "/games/particle-clicker/UPSTREAM.txt",
  },
  sdk: false,
  achievements: [],
  cover: { from: "#0b1d3a", to: "#38bdf8", glyph: "ship" },
};

/** Sus textos en inglés. */
export const en: GameText = {
  tagline: "A clicker through the history of particle physics.",
  authorName: "Igor Babuschkin, Kevin Dungs, Tadej Novak and Gabor Biro",
  holder: "Igor Babuschkin, Kevin Dungs, Tadej Novak and Gabor Biro",
  assetsLicense: "MIT (without the scientific publication figures of the original)",
  description:
    "Click the detector to collect data, research the discoveries that built modern particle physics, hire people and buy upgrades. Every discovery comes with a short explanation of what it is and how it was found. Made by Igor Babuschkin, Kevin Dungs, Tadej Novak and Gabor Biro at a 2014 hackathon.",
  controls: "Click or tap the detector to collect data; upgrades and research are in the panels.",
};

/** Cómo se captura (scripts/capture-screens.ts). */
export const capture: CaptureSettings = {
  steps: [{ clickAt: [0.5, 0.45] }, { clickAt: [0.5, 0.45] }, { clickAt: [0.5, 0.45] }, { wait: 1500 }, { shot: true }],
};
