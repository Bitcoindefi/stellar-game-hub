import { HUB_REPO } from "./credits";
import type { GameManifest } from "./types";

/**
 * Ports web no oficiales: juegos open source que sólo salían para escritorio
 * y que compilamos a web nosotros, con Emscripten y en un solo hilo (sin
 * SharedArrayBuffer ni COOP/COEP). El build está en `public/games/<id>/` y
 * todo lo que hace falta para rehacerlo (script, parches, shell, pre.js y
 * UPSTREAM.txt) en `ports/<id>/` del repo del hub. El código del original no
 * se sube: se enlaza su commit exacto (decisión del dueño, 2026-12-18).
 *
 * Van en "Juegos" (no tocan ninguna cadena), con `origin: "port"`: la ficha y
 * /creditos dicen "Port web no oficial". Guardan en IndexedDB (IDBFS), así
 * que las partidas quedan entre visitas sólo desde el origen de juegos
 * (`NEXT_PUBLIC_GAMES_ORIGIN`); con origen opaco se juegan igual, sin guardar.
 */

/**
 * El commit del repo del hub que agregó `ports/<id>/`. El segundo link a los
 * scripts del build va fijo a ese commit, no a una rama que se mueve.
 *
 * Ojo al mergear: si feature/hub-general se rebasea o se squashea, este
 * commit puede no quedar en GitHub. Entonces hay que cambiarlo por el commit
 * que agregó ports/ en main (ver ports/README.md). El primer link no depende
 * de esto: es la copia que sirve el hub junto al build.
 */
export const PORTS_COMMIT = "f2c0f8d76e857b2d0885c45a1ea35f5b25dd326f";

/** La carpeta `ports/<id>/` del repo del hub, en `PORTS_COMMIT`. */
export const portScriptsUrl = (id: string) => `${HUB_REPO}/tree/${PORTS_COMMIT}/ports/${id}`;

/**
 * La copia de `ports/<id>/` que sirve el hub junto al build (un test revisa
 * que sea igual): el primer link de "Cómo lo armamos". Hex-a-hop y Passage la
 * llevan en port/; Pingus en source/, con una página que lista los archivos.
 */
export const portServedScripts: Record<string, string> = {
  "hex-a-hop": "/games/hex-a-hop/port/UPSTREAM.txt",
  passage: "/games/passage/port/UPSTREAM.txt",
  pingus: "/games/pingus/source/index.html",
};

const HEXAHOP = {
  site: "https://hexahop.sourceforge.net",
  project: "https://sourceforge.net/projects/hexahop/",
  commit: "f3fc6e3f4682d8b3dc811849daf420749a136a4a",
};
/** La licencia del build de Hex-a-hop, con la del original entre paréntesis (en inglés, ver LICENSES_EN en i18n.ts). */
export const HEXAHOP_LICENSE = "GPL-3.0 (original: GPL-2.0-or-later)";
/** El texto de la GPL-3.0 que va junto al build: la licencia bajo la que lo distribuye el hub. */
const HEXAHOP_GPL3 = "/games/hex-a-hop/licenses/hex-a-hop/COPYING-GPL-3.0.txt";
const PASSAGE = { repo: "https://github.com/jasonrohrer/passage", commit: "2f713f261dc907f6feda106ebbee0464eeab791d" };
const PINGUS = { repo: "https://github.com/Pingus/pingus", commit: "ef3a8ee41b6bd401efec2db95a0cb9e5be80008e" };

export const portGames: GameManifest[] = [
  {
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
    author: { name: "Tom Beaumont", url: HEXAHOP.site },
    // El original es GPL-2.0-or-later; el build que sirve el hub va bajo la
    // GPL-3.0 (ver codeLicenseNote). La ficha, el panel y /creditos dicen lo
    // mismo: el panel enlaza el texto de la GPL-3.0 que va junto al build y
    // la ficha (que sólo acepta links https) el de la FSF.
    license: HEXAHOP_LICENSE,
    licenseUrl: "https://www.gnu.org/licenses/gpl-3.0.html",
    websiteUrl: HEXAHOP.site,
    origin: "port",
    openSource: {
      holder: "Tom Beaumont y colaboradores de Hex-a-hop",
      upstreamUrl: HEXAHOP.project,
      commit: HEXAHOP.commit,
      codeLicense: HEXAHOP_LICENSE,
      // GPLv2 sólo acepta ofrecer el código "desde el mismo lugar" que el
      // binario; la GPLv3 (6.d) permite un servidor de otro. Por eso el build
      // se distribuye bajo la GPLv3, que el "o posterior" permite, y su texto
      // va junto al de la GPLv2.
      codeLicenseNote:
        "El hub distribuye este build web bajo la GPL-3.0, como permite la cláusula \"versión 2 o posterior\" del original. Junto al build va también el texto de la GPL-2.0 (licenses/hex-a-hop/COPYING-GPL-2.0.txt). El código fuente correspondiente es el original en el commit enlazado más los scripts y parches del build.",
      licenseTextUrl: HEXAHOP_GPL3,
      assetsLicense:
        "Gráficos y niveles: GPL-2.0-or-later. Música y sonidos: CC BY-SA 3.0, CC BY 3.0 o dominio público, con el autor de cada uno en NOTICE.txt",
      assetsLicenseUrl: "/games/hex-a-hop/NOTICE.txt",
      sourceUrl: `https://sourceforge.net/p/hexahop/code/ci/${HEXAHOP.commit}/tree/`,
      buildScriptsUrl: portServedScripts["hex-a-hop"],
      buildScriptsRepoUrl: portScriptsUrl("hex-a-hop"),
      port: true,
    },
    sdk: false,
    achievements: [],
    cover: { from: "#0d1436", to: "#4ade80", glyph: "grid" },
  },
  {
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
    licenseUrl: `${PASSAGE.repo}/blob/${PASSAGE.commit}/documentation/html/index.html`,
    repoUrl: PASSAGE.repo,
    origin: "port",
    openSource: {
      holder: "Jason Rohrer",
      upstreamUrl: PASSAGE.repo,
      commit: PASSAGE.commit,
      codeLicense: "Dominio público",
      codeLicenseNote: "La librería minorGems también es de dominio público; miniz, que va adentro, es MIT.",
      licenseTextUrl: "/games/passage/LICENSES.txt",
      assetsLicense: "Dominio público (música, gráficos y fuentes del autor)",
      sourceUrl: `${PASSAGE.repo}/tree/${PASSAGE.commit}`,
      buildScriptsUrl: portServedScripts["passage"],
      buildScriptsRepoUrl: portScriptsUrl("passage"),
      port: true,
    },
    sdk: false,
    achievements: [],
    cover: { from: "#000000", to: "#c2410c", glyph: "dash" },
  },
  {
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
    author: { name: "Ingo Ruhnke y colaboradores de Pingus", url: PINGUS.repo },
    license: "GPL-3.0-or-later",
    licenseUrl: `${PINGUS.repo}/blob/${PINGUS.commit}/LICENSE.txt`,
    repoUrl: PINGUS.repo,
    origin: "port",
    openSource: {
      holder: "Ingo Ruhnke y colaboradores de Pingus",
      upstreamUrl: PINGUS.repo,
      commit: PINGUS.commit,
      codeLicense: "GPL-3.0-or-later",
      licenseTextUrl: "/games/pingus/licenses/Pingus-GPL-3.0.txt",
      // Revisado contra el commit, archivo por archivo (ports/pingus/UPSTREAM.txt).
      assetsLicense:
        "Niveles: GPL-3.0-or-later o GPL-2.0-or-later, como declara cada uno. Imágenes, sonidos y las 20 piezas de música (módulos .it y .s3m) no traen licencia propia y vienen en el repositorio GPL-3.0-or-later; los autores de la música son Joseph Toscano, H. Matthew Smith y Yuri Sucupira. Dos excepciones: sorcerer.it es un arreglo de Matt Simmonds adaptado para Pingus por Craig Timpany, y gd-matth.it (de H. Matthew Smith según AUTHORS) dice adentro que usa samples sacados de otro tema (\"orange juice theme\") de autor desconocido. Las pistas CC BY-SA 3.0 de Kev Bailey que nombra data/music/README no están en el repositorio ni en el build. Fuentes: SIL OFL 1.1",
      assetsLicenseUrl: "/games/pingus/licenses/Pingus-AUTHORS.txt",
      sourceUrl: `${PINGUS.repo}/tree/${PINGUS.commit}`,
      buildScriptsUrl: portServedScripts["pingus"],
      buildScriptsRepoUrl: portScriptsUrl("pingus"),
      port: true,
    },
    sdk: false,
    achievements: [],
    cover: { from: "#0b1d3a", to: "#5aa9ff", glyph: "memory" },
  },
];

/** Sus textos en inglés (ver i18n.ts), con los campos de licencia que en español llevan palabras. */
export const PORTS_EN: Record<
  string,
  {
    tagline: string;
    description: string;
    controls: string;
    authorName?: string;
    holder?: string;
    assetsLicense?: string;
    codeLicenseNote?: string;
  }
> = {
  "hex-a-hop": {
    tagline: "Hop across a board of hexagons and break every green tile.",
    description:
      "A logic puzzle: each green tile breaks when you jump off it, and to clear the level you must break them all without getting stuck. Then come ice, trampolines, lifts and lasers that change the path. Over a hundred handmade levels, a map to pick the next one and undo for every jump. It's an unofficial web port of Tom Beaumont's game.",
    controls: "Click or tap a neighbouring tile to jump, or use the Q, W, E, A, S and D keys. Undo: U, Backspace or right-click. Menu: Escape or middle-click.",
    holder: "Tom Beaumont and the Hex-a-hop contributors",
    codeLicenseNote:
      "The hub distributes this web build under GPL-3.0, as the upstream \"version 2 or later\" clause allows. The GPL-2.0 text ships with the build too (licenses/hex-a-hop/COPYING-GPL-2.0.txt). Its Corresponding Source is the upstream code at the linked commit plus the build scripts and patches.",
    assetsLicense:
      "Graphics and levels: GPL-2.0-or-later. Music and sounds: CC BY-SA 3.0, CC BY 3.0 or public domain, each with its author in NOTICE.txt",
  },
  passage: {
    tagline: "A whole life in five minutes.",
    description:
      "A short and well-known game by Jason Rohrer: you walk along a narrow strip while your character grows old, and in five minutes life is over. You can go with a companion or alone, dig down for chests or keep heading right. The score barely matters: it's a piece to play once and think about. It's an unofficial web port of the 2007 original.",
    controls: "Arrow keys or WASD to walk; any key, click or tap to start. On a phone, the pad that appears at the bottom.",
    codeLicenseNote: "The minorGems library is public domain too; miniz, built into it, is MIT.",
    assetsLicense: "Public domain (music, graphics and fonts by the author)",
  },
  pingus: {
    tagline: "Guide the penguins to the exit.",
    description:
      "The penguins keep walking and never look where they're going: you give them jobs so they reach the exit. Dig, build bridges, hold the others back, float with an umbrella or blow up a wall. Each level asks you to save a number of them before time runs out. It has a story mode with a world map and dozens of levels. It's an unofficial web port of the free game by Ingo Ruhnke and contributors.",
    controls:
      "Pick a job in the bar on the left, then click or tap a penguin to give it. Arrow keys to move the view, Escape to pause.",
    authorName: "Ingo Ruhnke and the Pingus contributors",
    holder: "Ingo Ruhnke and the Pingus contributors",
    assetsLicense:
      "Levels: GPL-3.0-or-later or GPL-2.0-or-later, as each one declares. Images, sounds and the 20 music pieces (.it and .s3m modules) carry no license of their own and come in the GPL-3.0-or-later repository; the music is by Joseph Toscano, H. Matthew Smith and Yuri Sucupira. Two exceptions: sorcerer.it is an arrangement by Matt Simmonds adapted for Pingus by Craig Timpany, and gd-matth.it (by H. Matthew Smith per AUTHORS) says inside that it uses samples ripped from another track (\"orange juice theme\") whose author is unknown. The CC BY-SA 3.0 tracks by Kev Bailey named in data/music/README are not in the repository or the build. Fonts: SIL OFL 1.1",
  },
};
