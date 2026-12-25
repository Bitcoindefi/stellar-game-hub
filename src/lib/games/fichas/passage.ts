import { portScriptsUrl, portServedScripts } from "../port-scripts";
import type { CaptureSettings, GameManifest, GameText } from "../types";

const UPSTREAM = { repo: "https://github.com/jasonrohrer/passage", commit: "2f713f261dc907f6feda106ebbee0464eeab791d" };

export const game: GameManifest = {
  id: "passage",
  title: "Passage",
  tagline: "Una vida entera en cinco minutos.",
  description:
    "Un juego corto y muy conocido de Jason Rohrer: caminás por una franja angosta mientras tu personaje envejece, y en cinco minutos la vida se termina. Podés ir con compañía o sin ella, bajar a buscar cofres o seguir hacia la derecha. El puntaje casi no importa: es una pieza para jugar una vez y pensar. Es un port web no oficial del original de 2007.",
  genres: ["Exploración", "Casual"],
  entry: "/games/passage/index.html",
  controls: "Flechas o WASD para caminar; cualquier tecla, clic o toque para empezar. En el celular, la cruz que aparece abajo.",
  orientation: "landscape",
  touch: "yes",
  author: { name: "Jason Rohrer", url: "https://hcsoftware.sourceforge.net/passage/" },
  license: "Dominio público",
  // El original no trae un archivo de licencia: lo dice su página, en ese commit.
  licenseUrl: `${UPSTREAM.repo}/blob/${UPSTREAM.commit}/documentation/html/index.html`,
  repoUrl: UPSTREAM.repo,
  origin: "port",
  openSource: {
    holder: "Jason Rohrer",
    upstreamUrl: UPSTREAM.repo,
    commit: UPSTREAM.commit,
    codeLicense: "Dominio público",
    codeLicenseNote: "La librería minorGems también es de dominio público; miniz, que va adentro, es MIT.",
    licenseTextUrl: "/games/passage/LICENSES.txt",
    assetsLicense: "Dominio público (música, gráficos y fuentes del autor)",
    sourceUrl: `${UPSTREAM.repo}/tree/${UPSTREAM.commit}`,
    buildScriptsUrl: portServedScripts["passage"],
    buildScriptsRepoUrl: portScriptsUrl("passage"),
    port: true,
  },
  sdk: false,
  achievements: [],
  cover: { from: "#000000", to: "#c2410c", glyph: "dash" },
};

/** Sus textos en inglés. */
export const en: GameText = {
  tagline: "A whole life in five minutes.",
  description:
    "A short and well-known game by Jason Rohrer: you walk along a narrow strip while your character grows old, and in five minutes life is over. You can go with a companion or alone, dig down for chests or keep heading right. The score barely matters: it's a piece to play once and think about. It's an unofficial web port of the 2007 original.",
  controls: "Arrow keys or WASD to walk; any key, click or tap to start. On a phone, the pad that appears at the bottom.",
  codeLicenseNote: "The minorGems library is public domain too; miniz, built into it, is MIT.",
  assetsLicense: "Public domain (music, graphics and fonts by the author)",
};

/** Cómo se captura (scripts/capture-screens.ts). */
export const capture: CaptureSettings = {
  // Arranca con una pantalla de inicio: una tecla.
  before: [{ press: "Space" }, { wait: 2500 }],
  steps: [{ hold: ["ArrowRight", 4000] }, { wait: 500 }, { shot: true }, { hold: ["ArrowDown", 2500] }, { shot: true }],
};
