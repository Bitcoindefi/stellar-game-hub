import { portScriptsUrl, portServedScripts } from "../port-scripts";
import type { CaptureSettings, GameManifest, GameText } from "../types";

const UPSTREAM = {
  site: "https://hexahop.sourceforge.net",
  project: "https://sourceforge.net/projects/hexahop/",
  commit: "f3fc6e3f4682d8b3dc811849daf420749a136a4a",
};

/** La licencia del build de Hex-a-hop, con la del original entre paréntesis (en inglés, ver LICENSES_EN en i18n.ts). */
export const HEXAHOP_LICENSE = "GPL-3.0 (original: GPL-2.0-or-later)";
/** El texto de la GPL-3.0 que va junto al build: la licencia bajo la que lo distribuye el hub. */
const GPL3_TEXT = "/games/hex-a-hop/licenses/hex-a-hop/COPYING-GPL-3.0.txt";

export const game: GameManifest = {
  id: "hex-a-hop",
  title: "Hex-a-hop",
  tagline: "Saltá por un tablero de hexágonos y rompé todas las baldosas verdes.",
  description:
    "Un puzzle de lógica: cada baldosa verde se rompe cuando saltás afuera de ella, y para pasar el nivel hay que romperlas todas sin quedarte encerrado. Después aparecen hielo, trampolines, ascensores y láseres que cambian el camino. Son más de cien niveles hechos a mano, con un mapa para elegir el próximo y la opción de deshacer cada salto. Es un port web no oficial del juego de Tom Beaumont.",
  genres: ["Puzzle"],
  entry: "/games/hex-a-hop/index.html",
  controls:
    "Clic o toque en una baldosa vecina para saltar, o las teclas Q, W, E, A, S y D. Deshacer: U, Retroceso o clic derecho. Menú: Escape o clic del medio.",
  orientation: "landscape",
  // Se salta con el dedo, pero deshacer y el menú piden teclado o mouse.
  touch: "partial",
  author: { name: "Tom Beaumont", url: UPSTREAM.site },
  // El original es GPL-2.0-or-later; el build que sirve el hub va bajo la
  // GPL-3.0 (ver codeLicenseNote). La ficha, el panel y /creditos dicen lo
  // mismo: el panel enlaza el texto de la GPL-3.0 que va junto al build y
  // la ficha (que sólo acepta links https) el de la FSF.
  license: HEXAHOP_LICENSE,
  licenseUrl: "https://www.gnu.org/licenses/gpl-3.0.html",
  websiteUrl: UPSTREAM.site,
  origin: "port",
  openSource: {
    holder: "Tom Beaumont y colaboradores de Hex-a-hop",
    upstreamUrl: UPSTREAM.project,
    commit: UPSTREAM.commit,
    codeLicense: HEXAHOP_LICENSE,
    // GPLv2 sólo acepta ofrecer el código "desde el mismo lugar" que el
    // binario; la GPLv3 (6.d) permite un servidor de otro. Por eso el build
    // se distribuye bajo la GPLv3, que el "o posterior" permite, y su texto
    // va junto al de la GPLv2.
    codeLicenseNote:
      "El hub distribuye este build web bajo la GPL-3.0, como permite la cláusula \"versión 2 o posterior\" del original. Junto al build va también el texto de la GPL-2.0 (licenses/hex-a-hop/COPYING-GPL-2.0.txt). El código fuente correspondiente es el original en el commit enlazado más los scripts y parches del build.",
    licenseTextUrl: GPL3_TEXT,
    assetsLicense:
      "Gráficos y niveles: GPL-2.0-or-later. Música y sonidos: CC BY-SA 3.0, CC BY 3.0 o dominio público, con el autor de cada uno en NOTICE.txt",
    assetsLicenseUrl: "/games/hex-a-hop/NOTICE.txt",
    sourceUrl: `https://sourceforge.net/p/hexahop/code/ci/${UPSTREAM.commit}/tree/`,
    buildScriptsUrl: portServedScripts["hex-a-hop"],
    buildScriptsRepoUrl: portScriptsUrl("hex-a-hop"),
    port: true,
  },
  sdk: false,
  achievements: [],
  cover: { from: "#0d1436", to: "#4ade80", glyph: "grid" },
};

/** Sus textos en inglés. */
export const en: GameText = {
  tagline: "Hop across a board of hexagons and break every green tile.",
  description:
    "A logic puzzle: each green tile breaks when you jump off it, and to clear the level you must break them all without getting stuck. Then come ice, trampolines, lifts and lasers that change the path. Over a hundred handmade levels, a map to pick the next one and undo for every jump. It's an unofficial web port of Tom Beaumont's game.",
  controls: "Click or tap a neighbouring tile to jump, or use the Q, W, E, A, S and D keys. Undo: U, Backspace or right-click. Menu: Escape or middle-click.",
  holder: "Tom Beaumont and the Hex-a-hop contributors",
  codeLicenseNote:
    "The hub distributes this web build under GPL-3.0, as the upstream \"version 2 or later\" clause allows. The GPL-2.0 text ships with the build too (licenses/hex-a-hop/COPYING-GPL-2.0.txt). Its Corresponding Source is the upstream code at the linked commit plus the build scripts and patches.",
  assetsLicense:
    "Graphics and levels: GPL-2.0-or-later. Music and sounds: CC BY-SA 3.0, CC BY 3.0 or public domain, each with its author in NOTICE.txt",
};

// "Start New Game", el mapa con el cartel del objetivo y, con una tecla, el primer nivel.
export const capture: CaptureSettings = {
  steps: [
    { press: "Enter" },
    { wait: 6000 },
    { shot: true },
    { clickAt: [0.5, 0.5] },
    { wait: 4000 },
    { press: "Space" },
    { wait: 3000 },
    { shot: true },
  ],
};
