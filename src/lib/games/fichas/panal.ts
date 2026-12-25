import type { CaptureSettings, GameManifest, GameText } from "../types";

const UPSTREAM = { repo: "https://github.com/Hextris/hextris", commit: "3f4847dc8fd7dab3d1c87e6324b9159d92fbd396" };

/** Hextris va como "Panal", sin nada que recuerde a otro juego. */
export const game: GameManifest = {
  id: "panal",
  title: "Panal",
  tagline: "Girá el hexágono y juntá bloques del mismo color.",
  description:
    "Los bloques caen desde los seis lados hacia un hexágono en el centro. Giralo para que se apilen bien: tres o más del mismo color que se tocan desaparecen y suman puntos. Si una pila se sale del borde gris, se termina. Es Hextris, de Logan Engstrom, Garrett Finucane, Noah Moroze y Michael Yang, con otro nombre.",
  genres: ["Arcade", "Puzzle"],
  entry: "/games/panal/index.html",
  controls: "Flechas izquierda y derecha para girar, flecha abajo para acelerar. En el celular, tocá el lado izquierdo o derecho de la pantalla.",
  orientation: "any",
  touch: "yes",
  author: { name: "Logan Engstrom, Garrett Finucane, Noah Moroze y Michael Yang", url: UPSTREAM.repo },
  license: "GPL-3.0-or-later",
  licenseUrl: `${UPSTREAM.repo}/blob/${UPSTREAM.commit}/LICENSE.md`,
  repoUrl: UPSTREAM.repo,
  origin: "third-party",
  openSource: {
    holder: "Logan Engstrom, Garrett Finucane, Noah Moroze y Michael Yang",
    upstreamUrl: UPSTREAM.repo,
    commit: UPSTREAM.commit,
    codeLicense: "GPL-3.0-or-later",
    licenseTextUrl: "/games/panal/LICENSE.txt",
    assetsLicense: "GPL-3.0-or-later (fuente Exo 2: SIL OFL 1.1)",
    sourceUrl: `${UPSTREAM.repo}/tree/${UPSTREAM.commit}`,
    buildScriptsUrl: "/games/panal/UPSTREAM.txt",
  },
  sdk: false,
  achievements: [],
  cover: { from: "#ecf0f1", to: "#3498db", glyph: "stack" },
};

/** Sus textos en inglés. */
export const en: GameText = {
  tagline: "Spin the hexagon and match blocks of the same color.",
  authorName: "Logan Engstrom, Garrett Finucane, Noah Moroze and Michael Yang",
  holder: "Logan Engstrom, Garrett Finucane, Noah Moroze and Michael Yang",
  assetsLicense: "GPL-3.0-or-later (Exo 2 font: SIL OFL 1.1)",
  description:
    "Blocks fall from all six sides towards a hexagon in the middle. Spin it so they stack well: three or more of the same color touching disappear and score points. If a stack spills past the grey border, it's over. It's Hextris, by Logan Engstrom, Garrett Finucane, Noah Moroze and Michael Yang, under another name.",
  controls: "Left and right arrows to spin, down arrow to speed up. On a phone, tap the left or right side of the screen.",
};

/** Cómo se captura (scripts/capture-screens.ts). */
export const capture: CaptureSettings = {
  steps: [{ press: "Enter" }, { wait: 6000 }, { press: "ArrowLeft" }, { wait: 2500 }, { shot: true }],
};
