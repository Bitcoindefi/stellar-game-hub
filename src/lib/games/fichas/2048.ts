import type { CaptureSettings, CaptureStep, GameManifest, GameText } from "../types";

const UPSTREAM = { repo: "https://github.com/gabrielecirulli/2048", commit: "478b6ec346e3787f589e4af751378d06ded4cbbc" };

export const game: GameManifest = {
  id: "2048",
  title: "2048",
  tagline: "Juntá fichas iguales hasta llegar a 2048, y jugá un tablero distinto cada día.",
  description:
    "Deslizá todas las fichas del tablero hacia un lado: cuando dos con el mismo número se tocan, se suman en una sola. Cada jugada suma una ficha nueva, así que el tablero se llena rápido. El modo clásico es el de Gabriele Cirulli, con su código original. El Desafío diario te da un tablero por día, distinto al de los demás: cada jugada queda perforada en una cinta, y con esa cinta cualquiera puede volver a jugar tu partida y comprobar el puntaje.",
  genres: ["Puzzle", "Casual"],
  entry: "/games/2048/index.html",
  controls:
    "Flechas o WASD para mover las fichas; R empieza de nuevo en el clásico. En el celular, deslizá el dedo en cualquier parte de la pantalla. En una repetición, Espacio pausa.",
  orientation: "any",
  touch: "yes",
  author: { name: "Gabriele Cirulli", url: "https://github.com/gabrielecirulli" },
  license: "MIT",
  licenseUrl: `${UPSTREAM.repo}/blob/${UPSTREAM.commit}/LICENSE.txt`,
  repoUrl: UPSTREAM.repo,
  origin: "third-party",
  openSource: {
    holder: "Gabriele Cirulli",
    upstreamUrl: UPSTREAM.repo,
    commit: UPSTREAM.commit,
    codeLicense: "MIT",
    licenseTextUrl: "/games/2048/LICENSE.txt",
    assetsLicense: "MIT (la fuente Clear Sans es de Intel, Apache-2.0)",
    buildScriptsUrl: "/games/2048/UPSTREAM.txt",
  },
  // Recibe el nombre y la dirección pública del jugador (sólo mira si entró con
  // su cuenta), el tablero del día y la partida para repetir.
  sdk: true,
  hostedSdk: true,
  // Con todas las fichas nuevas en 4, el máximo posible es 3.932.100.
  maxScore: 4_000_000,
  achievements: [
    { id: "tile-512", title: "Calentando", description: "Llegaste a la ficha 512." },
    { id: "tile-1024", title: "A mitad de camino", description: "Llegaste a la ficha 1024." },
    { id: "tile-2048", title: "2048", description: "Llegaste a la ficha 2048." },
    { id: "tile-4096", title: "Más allá", description: "Llegaste a la ficha 4096." },
    { id: "daily", title: "Cita diaria", description: "Terminaste un desafío diario." },
  ],
  cover: { from: "#0d2426", to: "#ffc93c", glyph: "grid" },
};

/** Sus textos en inglés. */
export const en: GameText = {
  tagline: "Merge matching tiles until you reach 2048, and play a different board every day.",
  assetsLicense: "MIT (the Clear Sans font is by Intel, Apache-2.0)",
  description:
    "Slide every tile on the board to one side: when two tiles with the same number touch, they merge into one. Every move adds a new tile, so the board fills up fast. Classic mode is Gabriele Cirulli's, with its original code. The Daily Challenge gives you one board a day, different from everyone else's: every move is punched into a tape, and with that tape anyone can play your game again and check the score.",
  controls:
    "Arrow keys or WASD to move the tiles; R starts over in classic mode. On a phone, swipe anywhere on the screen. In a replay, Space pauses.",
  achievements: {
    "tile-512": { title: "Warming up", description: "You reached the 512 tile." },
    "tile-1024": { title: "Halfway there", description: "You reached the 1024 tile." },
    "tile-2048": { title: "2048", description: "You reached the 2048 tile." },
    "tile-4096": { title: "Beyond", description: "You reached the 4096 tile." },
    daily: { title: "Daily regular", description: "You finished a daily challenge." },
  },
};

/** `n` jugadas hacia una esquina, que es como se juega: el tablero se llena de fichas distintas. */
const moves = (n: number): CaptureStep[] =>
  Array.from({ length: n }, (_, i) => ({ press: ["ArrowLeft", "ArrowDown", "ArrowLeft", "ArrowDown", "ArrowRight", "ArrowUp"][i % 6] }));

/** Cómo se captura (scripts/capture-screens.ts): el clásico, el desafío (sin el hub, una práctica) y su repetición. */
export const capture: CaptureSettings = {
  before: [...moves(120), { wait: 900 }],
  steps: [
    { click: /^Desafío diario$/ },
    ...moves(110),
    { wait: 900 },
    { shot: true },
    // Hasta que no queden movimientos; lo que sobra no hace nada.
    ...moves(900),
    { wait: 1500 },
    { click: /^Ver la repetición$/ },
    { wait: 14_000 },
    { click: /^Pausar$/ },
    { wait: 500 },
    { shot: true },
  ],
};
