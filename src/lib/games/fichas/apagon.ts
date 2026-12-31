import type { CaptureSettings, CaptureStep, GameManifest, GameText } from "../types";

const REPO = "https://github.com/Bitcoindefi/stellar-game-hub";

export const game: GameManifest = {
  id: "apagon",
  title: "Apagón",
  tagline: "Apagá un edificio ventana por ventana. Cada toque también cambia las de al lado.",
  description:
    "En esta cuadra nadie apaga la luz, y así no hay quien vea las estrellas. Tocás una ventana y cambia ella, y también las de arriba, abajo y los costados. La cuadra tiene ocho edificios, del más fácil al más bravo, y en cada uno la meta es la menor cantidad de toques posible. El Desafío diario te da un edificio por día, distinto al de los demás: cuando lo apagás, un contrato de Stellar vuelve a jugar tus toques y calcula el puntaje. Es también el juego de ejemplo del hub: son cuatro archivos sin dependencias, para que los copies y hagas el tuyo.",
  genres: ["Puzzle", "Casual"],
  entry: "/games/apagon/index.html",
  controls: "Un clic en cada ventana. Con el teclado, las flechas eligen la ventana y Espacio la toca; R empieza de nuevo. En una repetición, Espacio pausa.",
  orientation: "any",
  touch: "yes",
  author: { name: "Stellar Game Hub", url: REPO },
  license: "MIT",
  licenseUrl: `${REPO}/blob/main/LICENSE`,
  repoUrl: `${REPO}/tree/main/public/games/apagon`,
  origin: "original",
  openSource: {
    holder: "leocagli",
    upstreamUrl: REPO,
    codeLicense: "MIT",
    licenseTextUrl: "/games/apagon/LICENSE.txt",
    assetsLicense: "MIT (los dibujos y los sonidos los hace el código)",
  },
  // Recibe el edificio del día y la partida para repetir.
  sdk: true,
  // La cuadra: ocho edificios de 100 puntos cada uno.
  maxScore: 800,
  achievements: [
    { id: "first-dark", title: "Buenas noches", description: "Apagaste tu primer edificio." },
    { id: "perfect", title: "Ni un toque de más", description: "Apagaste un edificio con la menor cantidad de toques posible." },
    { id: "block", title: "Cuadra a oscuras", description: "Apagaste los ocho edificios de la cuadra." },
    { id: "daily", title: "Cita diaria", description: "Terminaste un desafío diario." },
  ],
  cover: { from: "#121731", to: "#ffd34d", glyph: "grid" },
};

/** Sus textos en inglés. */
export const en: GameText = {
  tagline: "Turn off a building, window by window. Every press also flips the ones next to it.",
  assetsLicense: "MIT (the code makes the drawings and the sounds)",
  description:
    "Nobody on this block turns the lights off, so nobody gets to see the stars. Press a window and it changes, and so do the ones above, below and beside it. The block has eight buildings, from the easiest to the toughest, and in each one the goal is the fewest presses possible. The Daily Challenge gives you one building a day, different from everyone else's: when it goes dark, a Stellar contract plays your presses again and works out the score. It is also the hub's example game: four files with no dependencies, for you to copy and make your own.",
  controls: "Click each window. On a keyboard, the arrows choose a window and Space presses it; R starts over. In a replay, Space pauses.",
  achievements: {
    "first-dark": { title: "Good night", description: "You turned off your first building." },
    perfect: { title: "Not one press too many", description: "You turned off a building with the fewest presses possible." },
    block: { title: "The whole block", description: "You turned off all eight buildings on the block." },
    daily: { title: "Daily regular", description: "You finished a daily challenge." },
  },
};

/** Toca esas ventanas con el teclado, saliendo de `from`. Cada edificio empieza en la del medio, la 12. */
const press = (from: number, ...cells: number[]): CaptureStep[] => {
  const steps: CaptureStep[] = [];
  let at = from;
  for (const cell of cells) {
    const down = Math.floor(cell / 5) - Math.floor(at / 5);
    const right = (cell % 5) - (at % 5);
    for (let i = 0; i < Math.abs(down); i++) steps.push({ press: down > 0 ? "ArrowDown" : "ArrowUp" });
    for (let i = 0; i < Math.abs(right); i++) steps.push({ press: right > 0 ? "ArrowRight" : "ArrowLeft" });
    steps.push({ press: "Space" });
    at = cell;
  }
  return steps;
};
/** Apagado el edificio, el botón de pasar al siguiente ya tiene el foco. */
const nextBuilding: CaptureStep[] = [{ wait: 400 }, { press: "Enter" }, { wait: 300 }];

/** Cómo se captura (scripts/capture-screens.ts): el primer edificio tiene solución conocida; los demás salen al azar. */
export const capture: CaptureSettings = {
  // La primera flecha sólo pone el foco en la ventana del medio.
  before: [{ press: "ArrowUp" }, ...press(12, 12), ...nextBuilding, ...press(12, 0, 4, 7, 16, 18, 24), { wait: 900 }],
  steps: [...press(24, 20, 11, 13, 2), { wait: 900 }, { shot: true }],
};
