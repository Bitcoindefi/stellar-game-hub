import type { GameManifest } from "./types";

/**
 * Juegos open source que ya son web y que el hub sirve desde
 * `public/games/<id>/`, copiados por `ports/web-imports/import.py` desde su
 * repositorio original en un commit exacto. Cada carpeta trae las licencias,
 * un UPSTREAM.txt (repositorio, commit, cambios y cómo rehacerlo) y, si el
 * hub cambió algo, hub-changes.patch con el diff exacto.
 *
 * Van en "Juegos" (no tocan ninguna cadena) y con `origin: "third-party"`:
 * no los portamos, sólo los alojamos. Revisado el 2026-12-18:
 *  - Sin analytics, sin anuncios y sin links a tiendas: el hub los saca.
 *  - Hextris va como "Panal", sin nada que recuerde a otro juego.
 *  - c4 va como "Cuatro en línea" (el nombre original es una marca) y sin su
 *    modo online, que usa el servidor del autor.
 *  - Particle Clicker va sin marcas del CERN ni las figuras de publicaciones
 *    científicas, que no tienen una licencia clara.
 *  - Tower Game (iamkun/tower_game) quedó afuera: es un clon declarado de un
 *    juego comercial y sus gráficos, su música y su fuente no dicen de dónde
 *    salen.
 */

/** El código exacto de un commit en GitHub: lo que piden GPL y MPL. */
const tree = (repo: string, commit: string) => `${repo}/tree/${commit}`;

const G2048 = { repo: "https://github.com/gabrielecirulli/2048", commit: "478b6ec346e3787f589e4af751378d06ded4cbbc" };
const HEXTRIS = { repo: "https://github.com/Hextris/hextris", commit: "3f4847dc8fd7dab3d1c87e6324b9159d92fbd396" };
const ADR = { repo: "https://github.com/doublespeakgames/adarkroom", commit: "1fada4620b6c66bd07bf15a3f1eb8223df8bc1d7" };
const EVOLVE = { repo: "https://github.com/pmotschmann/Evolve", commit: "3436358dcd03d9f9e071d51ea071e0a78c0322e4" };
const PARTICLE = { repo: "https://github.com/particle-clicker/particle-clicker", commit: "d6762d54eced10cca613262072fe5b44d157aa38" };
const C4 = { repo: "https://github.com/kenrick95/c4", commit: "3f7eca436eec1bdb67b163ba7aa193739600135b" };
// git.tartarus.org responde 403 a los clientes automáticos; el sitio del proyecto es la página pública.
// La URL para clonar (git.tartarus.org/simon/puzzles.git) queda en UPSTREAM.txt.
const PUZZLES = { repo: "https://www.chiark.greenend.org.uk/~sgtatham/puzzles/", commit: "8291b0109dbc5d67042dea5b280dbb9905466bc1" };
const NEVERBALL = { repo: "https://github.com/Neverball/neverball", commit: "201c506b5c35ed8697c332d8424fb171f261a4a9" };

export const openSourceGames: GameManifest[] = [
  {
    id: "2048",
    title: "2048",
    tagline: "Juntá fichas iguales hasta llegar a 2048.",
    description:
      "Deslizá todas las fichas del tablero hacia un lado: cuando dos con el mismo número se tocan, se suman en una sola. Cada jugada suma una ficha nueva, así que el tablero se llena rápido. El clásico de Gabriele Cirulli, con su código original.",
    genres: ["Puzzle", "Casual"],
    entry: "/games/2048/index.html",
    controls: "Flechas del teclado para mover las fichas. En el celular, deslizá el dedo sobre el tablero.",
    orientation: "any",
    touch: "yes",
    author: { name: "Gabriele Cirulli", url: "https://github.com/gabrielecirulli" },
    license: "MIT",
    licenseUrl: `${G2048.repo}/blob/${G2048.commit}/LICENSE.txt`,
    repoUrl: G2048.repo,
    origin: "third-party",
    openSource: {
      holder: "Gabriele Cirulli",
      upstreamUrl: G2048.repo,
      commit: G2048.commit,
      codeLicense: "MIT",
      licenseTextUrl: "/games/2048/LICENSE.txt",
      assetsLicense: "MIT (la fuente Clear Sans es de Intel, Apache-2.0)",
      buildScriptsUrl: "/games/2048/UPSTREAM.txt",
    },
    sdk: false,
    achievements: [],
    cover: { from: "#faf8ef", to: "#edc22e", glyph: "grid" },
  },
  {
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
    author: { name: "Logan Engstrom, Garrett Finucane, Noah Moroze y Michael Yang", url: HEXTRIS.repo },
    license: "GPL-3.0-or-later",
    licenseUrl: `${HEXTRIS.repo}/blob/${HEXTRIS.commit}/LICENSE.md`,
    repoUrl: HEXTRIS.repo,
    origin: "third-party",
    openSource: {
      holder: "Logan Engstrom, Garrett Finucane, Noah Moroze y Michael Yang",
      upstreamUrl: HEXTRIS.repo,
      commit: HEXTRIS.commit,
      codeLicense: "GPL-3.0-or-later",
      licenseTextUrl: "/games/panal/LICENSE.txt",
      assetsLicense: "GPL-3.0-or-later (fuente Exo 2: SIL OFL 1.1)",
      sourceUrl: tree(HEXTRIS.repo, HEXTRIS.commit),
      buildScriptsUrl: "/games/panal/UPSTREAM.txt",
    },
    sdk: false,
    achievements: [],
    cover: { from: "#ecf0f1", to: "#3498db", glyph: "stack" },
  },
  {
    id: "a-dark-room",
    title: "A Dark Room",
    tagline: "Una aventura de texto que empieza con un fuego.",
    description:
      "Te despertás en una habitación oscura y lo único que podés hacer es prender el fuego. De a poco aparece una aldea, después un mundo para explorar y una historia que conviene descubrir sin spoilers. Es una aventura de texto minimalista, mitad juego de gestión y mitad exploración.",
    genres: ["RPG", "Exploración"],
    entry: "/games/a-dark-room/index.html",
    controls: "Mouse o toque en los botones. En el mapa, flechas o WASD para moverte, o deslizá el dedo.",
    orientation: "any",
    touch: "yes",
    author: { name: "Doublespeak Games", url: ADR.repo },
    license: "MPL-2.0",
    licenseUrl: `${ADR.repo}/blob/${ADR.commit}/LICENSE.md`,
    repoUrl: ADR.repo,
    origin: "third-party",
    openSource: {
      holder: "Doublespeak Games y colaboradores",
      upstreamUrl: ADR.repo,
      commit: ADR.commit,
      codeLicense: "MPL-2.0",
      licenseTextUrl: "/games/a-dark-room/LICENSE.txt",
      assetsLicense: "MPL-2.0 (el repositorio no declara otra licencia para imágenes y audio)",
      sourceUrl: tree(ADR.repo, ADR.commit),
      buildScriptsUrl: "/games/a-dark-room/UPSTREAM.txt",
    },
    sdk: false,
    achievements: [],
    cover: { from: "#000000", to: "#5c4a2e", glyph: "sword" },
  },
  {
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
    licenseUrl: `${EVOLVE.repo}/blob/${EVOLVE.commit}/LICENSE`,
    repoUrl: EVOLVE.repo,
    origin: "third-party",
    openSource: {
      holder: "pmotschmann y colaboradores de Evolve",
      upstreamUrl: EVOLVE.repo,
      commit: EVOLVE.commit,
      codeLicense: "MPL-2.0",
      licenseTextUrl: "/games/evolve/LICENSE.txt",
      assetsLicense: "MPL-2.0 (Weather Icons: SIL OFL 1.1 y MIT)",
      sourceUrl: tree(EVOLVE.repo, EVOLVE.commit),
      buildScriptsUrl: "/games/evolve/UPSTREAM.txt",
    },
    sdk: false,
    achievements: [],
    cover: { from: "#0f172a", to: "#16a34a", glyph: "grid" },
  },
  {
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
    author: { name: "Igor Babuschkin, Kevin Dungs, Tadej Novak y Gabor Biro", url: PARTICLE.repo },
    license: "MIT",
    licenseUrl: `${PARTICLE.repo}/blob/${PARTICLE.commit}/LICENSE`,
    repoUrl: PARTICLE.repo,
    origin: "third-party",
    openSource: {
      holder: "Igor Babuschkin, Kevin Dungs, Tadej Novak y Gabor Biro",
      upstreamUrl: PARTICLE.repo,
      commit: PARTICLE.commit,
      codeLicense: "MIT",
      licenseTextUrl: "/games/particle-clicker/LICENSE.txt",
      assetsLicense: "MIT (sin las figuras de publicaciones científicas del original)",
      buildScriptsUrl: "/games/particle-clicker/UPSTREAM.txt",
    },
    sdk: false,
    achievements: [],
    cover: { from: "#0b1d3a", to: "#38bdf8", glyph: "ship" },
  },
  {
    id: "cuatro-en-linea",
    title: "Cuatro en línea",
    tagline: "Soltá fichas y alineá cuatro antes que el otro.",
    description:
      "El clásico de dos jugadores: por turnos, cada uno suelta una ficha en una de las siete columnas y la ficha cae hasta el fondo. Gana el primero que alinea cuatro en horizontal, vertical o diagonal. Jugá contra la computadora o con otra persona en el mismo dispositivo.",
    genres: ["Estrategia", "Casual"],
    entry: "/games/cuatro-en-linea/index.html",
    controls: "Clic o toque en una columna para soltar la ficha. Con teclado, las teclas 1 a 7.",
    orientation: "any",
    touch: "yes",
    author: { name: "Kenrick", url: C4.repo },
    license: "MIT",
    licenseUrl: `${C4.repo}/blob/a572b2af70bd8e0ef4568a6fc688dde2a2d8d131/LICENSE`,
    repoUrl: C4.repo,
    origin: "third-party",
    openSource: {
      holder: "Kenrick",
      upstreamUrl: C4.repo,
      commit: C4.commit,
      codeLicense: "MIT",
      licenseTextUrl: "/games/cuatro-en-linea/LICENSE.txt",
      assetsLicense: "MIT",
      buildScriptsUrl: "/games/cuatro-en-linea/UPSTREAM.txt",
    },
    sdk: false,
    achievements: [],
    cover: { from: "#1e3a8a", to: "#facc15", glyph: "grid" },
  },
  {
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
      upstreamUrl: PUZZLES.repo,
      commit: PUZZLES.commit,
      codeLicense: "MIT",
      licenseTextUrl: "/games/rompecabezas/LICENCE.txt",
      assetsLicense: "MIT",
      buildScriptsUrl: "/games/rompecabezas/UPSTREAM.txt",
    },
    sdk: false,
    achievements: [],
    cover: { from: "#f4f1ea", to: "#475569", glyph: "grid" },
  },
  {
    id: "neverball",
    title: "Neverball",
    tagline: "Incliná el piso y llevá la bola hasta la meta.",
    description:
      "No movés la bola: inclinás el nivel entero. Juntá monedas para abrir la salida y llegá antes de que se acabe el tiempo, sin caerte por los bordes. Son más de cien niveles en 3D, desde rampas fáciles hasta laberintos que piden precisión. Es el build web oficial del proyecto Neverball.",
    genres: ["Arcade", "Puzzle"],
    entry: "/games/neverball/index.html",
    controls: "Mouse para inclinar el piso; en el celular, deslizá el dedo. Clic o toque en los menús, Escape para pausar.",
    orientation: "landscape",
    touch: "yes",
    author: { name: "Neverball", url: "https://neverball.org" },
    license: "GPL-3.0",
    licenseUrl: `${NEVERBALL.repo}/blob/${NEVERBALL.commit}/LICENSE.md`,
    repoUrl: NEVERBALL.repo,
    websiteUrl: "https://neverball.org",
    origin: "third-party",
    openSource: {
      holder: "Robert Kooima y los colaboradores de Neverball",
      upstreamUrl: NEVERBALL.repo,
      commit: NEVERBALL.commit,
      codeLicense: "GPL-3.0",
      codeLicenseNote:
        "Neverball es GPL-2.0-or-later, pero share/ease.c es GPLv3: el build que sirve el hub, que lo incluye, se distribuye bajo la GPLv3.",
      licenseTextUrl: "/games/neverball/doc/legal/license-GPL-3.0.txt",
      assetsLicense: "GPL-2.0-or-later (fuentes DejaVu y WenQuanYi con sus licencias, ver doc/legal)",
      assetsLicenseUrl: "/games/neverball/LICENSE.txt",
      sourceUrl: tree(NEVERBALL.repo, NEVERBALL.commit),
      buildScriptsUrl: "/games/neverball/UPSTREAM.txt",
    },
    sdk: false,
    achievements: [],
    cover: { from: "#0c1445", to: "#f59e0b", glyph: "dash" },
  },
];

/**
 * Sus textos en inglés (ver i18n.ts). Además de los de siempre, lo que en
 * español lleva palabras: el título, el nombre del autor, el titular y las
 * aclaraciones de licencia.
 */
export const OPEN_SOURCE_EN: Record<
  string,
  {
    title?: string;
    tagline: string;
    description: string;
    controls?: string;
    authorName?: string;
    holder?: string;
    assetsLicense?: string;
    codeLicenseNote?: string;
  }
> = {
  "2048": {
    tagline: "Merge matching tiles until you reach 2048.",
    assetsLicense: "MIT (the Clear Sans font is by Intel, Apache-2.0)",
    description:
      "Slide every tile on the board to one side: when two tiles with the same number touch, they merge into one. Every move adds a new tile, so the board fills up fast. Gabriele Cirulli's classic, with its original code.",
    controls: "Arrow keys to move the tiles. On a phone, swipe on the board.",
  },
  panal: {
    tagline: "Spin the hexagon and match blocks of the same color.",
    authorName: "Logan Engstrom, Garrett Finucane, Noah Moroze and Michael Yang",
    holder: "Logan Engstrom, Garrett Finucane, Noah Moroze and Michael Yang",
    assetsLicense: "GPL-3.0-or-later (Exo 2 font: SIL OFL 1.1)",
    description:
      "Blocks fall from all six sides towards a hexagon in the middle. Spin it so they stack well: three or more of the same color touching disappear and score points. If a stack spills past the grey border, it's over. It's Hextris, by Logan Engstrom, Garrett Finucane, Noah Moroze and Michael Yang, under another name.",
    controls: "Left and right arrows to spin, down arrow to speed up. On a phone, tap the left or right side of the screen.",
  },
  "a-dark-room": {
    tagline: "A text adventure that starts with a fire.",
    holder: "Doublespeak Games and contributors",
    assetsLicense: "MPL-2.0 (the repository declares no other license for images and audio)",
    description:
      "You wake up in a dark room and all you can do is light the fire. Little by little a village appears, then a world to explore and a story best discovered without spoilers. A minimalist text adventure, half management game and half exploration.",
    controls: "Mouse or tap on the buttons. On the map, arrows or WASD to move, or swipe.",
  },
  evolve: {
    tagline: "From primordial soup to a space empire.",
    holder: "pmotschmann and the Evolve contributors",
    assetsLicense: "MPL-2.0 (Weather Icons: SIL OFL 1.1 and MIT)",
    description:
      "A long incremental game: you start as a cell, evolve into a species and then run a whole civilization, with jobs, buildings, research, trade and wars, until you reach space. It mixes clicker and idle with lots of micromanagement.",
    controls: "Mouse or tap on the buttons and tabs. Hover over something to see what it does.",
  },
  "particle-clicker": {
    tagline: "A clicker through the history of particle physics.",
    authorName: "Igor Babuschkin, Kevin Dungs, Tadej Novak and Gabor Biro",
    holder: "Igor Babuschkin, Kevin Dungs, Tadej Novak and Gabor Biro",
    assetsLicense: "MIT (without the scientific publication figures of the original)",
    description:
      "Click the detector to collect data, research the discoveries that built modern particle physics, hire people and buy upgrades. Every discovery comes with a short explanation of what it is and how it was found. Made by Igor Babuschkin, Kevin Dungs, Tadej Novak and Gabor Biro at a 2014 hackathon.",
    controls: "Click or tap the detector to collect data; upgrades and research are in the panels.",
  },
  "cuatro-en-linea": {
    title: "Four in a Row",
    tagline: "Drop discs and line up four before your rival.",
    description:
      "The two-player classic: taking turns, each player drops a disc into one of seven columns and it falls to the bottom. The first to line up four horizontally, vertically or diagonally wins. Play against the computer or with someone else on the same device.",
    controls: "Click or tap a column to drop your disc. With a keyboard, keys 1 to 7.",
  },
  rompecabezas: {
    title: "Simon Tatham's Puzzles",
    holder: "Simon Tatham and contributors",
    tagline: "Forty logic puzzles, no luck and no tricks.",
    description:
      "Simon Tatham's classic collection: Mines, Bridges, Solo and dozens more, each with fresh boards generated on the spot and always a solution you can reason out. It's the project's official web build, with a hub index to pick from.",
    controls:
      "Click or tap the board; some puzzles use right-click (on a phone, press and hold) or the keyboard. Each one has its instructions below the board.",
  },
  neverball: {
    tagline: "Tilt the floor and roll the ball to the goal.",
    holder: "Robert Kooima and the Neverball contributors",
    assetsLicense: "GPL-2.0-or-later (DejaVu and WenQuanYi fonts under their own licenses, see doc/legal)",
    codeLicenseNote:
      "Neverball is GPL-2.0-or-later, but share/ease.c is GPLv3: the build the hub serves includes it, so it is distributed under the GPLv3.",
    description:
      "You don't move the ball: you tilt the whole level. Collect coins to open the exit and get there before time runs out, without falling off the edges. Over a hundred 3D levels, from easy ramps to mazes that demand precision. It's the official web build of the Neverball project.",
    controls: "Mouse to tilt the floor; on a phone, swipe. Click or tap in the menus, Escape to pause.",
  },
};
