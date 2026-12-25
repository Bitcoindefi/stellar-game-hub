import { portScriptsUrl, portServedScripts } from "../port-scripts";
import type { CaptureSettings, GameManifest, GameText } from "../types";

const UPSTREAM = { repo: "https://github.com/Pingus/pingus", commit: "ef3a8ee41b6bd401efec2db95a0cb9e5be80008e" };

export const game: GameManifest = {
  id: "pingus",
  title: "Pingus",
  tagline: "Guiá a los pingüinos hasta la salida.",
  description:
    "Los pingüinos caminan sin parar y no miran por dónde van: vos les das tareas para que lleguen a la salida. Cavar, construir puentes, frenar al resto, flotar con un paraguas o hacer volar un muro. Cada nivel pide salvar a cierta cantidad antes de que se acabe el tiempo. Tiene un modo historia con mapa del mundo y decenas de niveles. Es un port web no oficial del juego libre de Ingo Ruhnke y sus colaboradores.",
  genres: ["Puzzle", "Estrategia"],
  entry: "/games/pingus/index.html",
  controls:
    "Elegí una tarea en la barra de la izquierda y hacé clic o tocá un pingüino para dársela. Flechas del teclado para mover la vista, Escape para pausar.",
  orientation: "landscape",
  // Las tareas se dan con el dedo; mover la vista en niveles grandes pide teclado o mouse.
  touch: "partial",
  author: { name: "Ingo Ruhnke y colaboradores de Pingus", url: UPSTREAM.repo },
  license: "GPL-3.0-or-later",
  licenseUrl: `${UPSTREAM.repo}/blob/${UPSTREAM.commit}/LICENSE.txt`,
  repoUrl: UPSTREAM.repo,
  origin: "port",
  openSource: {
    holder: "Ingo Ruhnke y colaboradores de Pingus",
    upstreamUrl: UPSTREAM.repo,
    commit: UPSTREAM.commit,
    codeLicense: "GPL-3.0-or-later",
    licenseTextUrl: "/games/pingus/licenses/Pingus-GPL-3.0.txt",
    // Revisado contra el commit, archivo por archivo (ports/pingus/UPSTREAM.txt).
    assetsLicense:
      "Niveles: GPL-3.0-or-later o GPL-2.0-or-later, como declara cada uno. Imágenes, sonidos y las 20 piezas de música (módulos .it y .s3m) no traen licencia propia y vienen en el repositorio GPL-3.0-or-later; los autores de la música son Joseph Toscano, H. Matthew Smith y Yuri Sucupira. Dos excepciones: sorcerer.it es un arreglo de Matt Simmonds adaptado para Pingus por Craig Timpany, y gd-matth.it (de H. Matthew Smith según AUTHORS) dice adentro que usa samples sacados de otro tema (\"orange juice theme\") de autor desconocido. Las pistas CC BY-SA 3.0 de Kev Bailey que nombra data/music/README no están en el repositorio ni en el build. Fuentes: SIL OFL 1.1",
    assetsLicenseUrl: "/games/pingus/licenses/Pingus-AUTHORS.txt",
    sourceUrl: `${UPSTREAM.repo}/tree/${UPSTREAM.commit}`,
    buildScriptsUrl: portServedScripts["pingus"],
    buildScriptsRepoUrl: portScriptsUrl("pingus"),
    port: true,
  },
  sdk: false,
  achievements: [],
  cover: { from: "#0b1d3a", to: "#5aa9ff", glyph: "memory" },
};

/** Sus textos en inglés. */
export const en: GameText = {
  tagline: "Guide the penguins to the exit.",
  description:
    "The penguins keep walking and never look where they're going: you give them jobs so they reach the exit. Dig, build bridges, hold the others back, float with an umbrella or blow up a wall. Each level asks you to save a number of them before time runs out. It has a story mode with a world map and dozens of levels. It's an unofficial web port of the free game by Ingo Ruhnke and contributors.",
  controls:
    "Pick a job in the bar on the left, then click or tap a penguin to give it. Arrow keys to move the view, Escape to pause.",
  authorName: "Ingo Ruhnke and the Pingus contributors",
  holder: "Ingo Ruhnke and the Pingus contributors",
  assetsLicense:
    "Levels: GPL-3.0-or-later or GPL-2.0-or-later, as each one declares. Images, sounds and the 20 music pieces (.it and .s3m modules) carry no license of their own and come in the GPL-3.0-or-later repository; the music is by Joseph Toscano, H. Matthew Smith and Yuri Sucupira. Two exceptions: sorcerer.it is an arrangement by Matt Simmonds adapted for Pingus by Craig Timpany, and gd-matth.it (by H. Matthew Smith per AUTHORS) says inside that it uses samples ripped from another track (\"orange juice theme\") whose author is unknown. The CC BY-SA 3.0 tracks by Kev Bailey named in data/music/README are not in the repository or the build. Fonts: SIL OFL 1.1",
};

/** Cómo se captura (scripts/capture-screens.ts). */
export const capture: CaptureSettings = {
  // Arranca con una pantalla de inicio: un botón.
  before: [{ click: /^(jugar|play)$/i }, { wait: 12000 }],
  // El menú se dibuja en el canvas: "Niveles", el primer grupo, su primer nivel (dos toques: el
  // primero puede llegar antes que la lista) y "Jugar". La lista de niveles no va en las capturas
  // (un nivel se llama como un juego comercial).
  steps: [
    { clickAt: [0.4, 0.57] },
    { wait: 5000 },
    { clickAt: [0.5, 0.35] },
    { wait: 6000 },
    { clickAt: [0.4, 0.33] },
    { wait: 4000 },
    { clickAt: [0.4, 0.33] },
    { wait: 6000 },
    { clickAt: [0.716, 0.754] },
    { wait: 12000 },
    { shot: true },
  ],
};
