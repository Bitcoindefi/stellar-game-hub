import type { CaptureSettings, GameManifest, GameText } from "../types";

/**
 * Martiall. Va en Juegos: no toca ninguna cadena. El hub abre su modo Pelea
 * (#pelea); la app entera, con clases, comunidad y videos, queda en su sitio.
 *
 * La cámara (track.js y pelea.js de su repo, revisados el 2026-12-27): el video
 * se lee en el aparato con MediaPipe, que se baja de jsDelivr y de Google. La
 * Pelea no graba ni manda imágenes. Se activa con un botón del juego.
 */
export const game: GameManifest = {
  id: "martiall",
  title: "Martiall",
  tagline: "Una pelea que se juega con el cuerpo.",
  description:
    "Enfrente tenés un rival con barra de vida, y los golpes los tirás de verdad: la cámara te mira y puntúa cada uno. Cuando ataca él, avisa con un color si hay que cubrirse, esquivar o levantar la rodilla. Son tres rounds de un minuto y tres rivales, cada uno más rápido que el anterior. La imagen se analiza en tu aparato: la pelea no la graba ni la manda a ningún lado. Sin cámara se puede practicar, sin puntaje. Está en español.",
  genres: ["Peleas", "Arcade"],
  entry: "https://martiall.vercel.app/#pelea",
  controls: "Tu cuerpo. Apoyá el teléfono o la computadora a la altura del pecho y parate a dos metros. Cada golpe va cuando su dibujo entra en el círculo.",
  orientation: "any",
  touch: "yes",
  author: { name: "Bitcoindefi", url: "https://github.com/Bitcoindefi" },
  // El repo no declara una licencia propia.
  license: "Ver repo",
  repoUrl: "https://github.com/Bitcoindefi/martiall",
  websiteUrl: "https://martiall.vercel.app",
  origin: "original",
  // La cámara, para jugar; la pantalla encendida, porque nadie la toca mientras pelea.
  permissions: ["camera", "screen-wake-lock"],
  sdk: false,
  achievements: [],
  cover: { from: "#1b1030", to: "#ff5a36", glyph: "shield" },
  featured: true,
};

/** Sus textos en inglés. */
export const en: GameText = {
  tagline: "A fight you play with your body.",
  description:
    "There's a rival in front of you with a health bar, and you throw the punches for real: the camera watches and scores each one. When they attack, a color tells you to cover, dodge or raise your knee. Three one-minute rounds and three rivals, each faster than the last. The picture is analyzed on your device: the fight doesn't record it or send it anywhere. You can practice without a camera, with no score. The game is in Spanish.",
  controls: "Your body. Rest your phone or computer at chest height and stand two metres away. Throw each move when its picture reaches the circle.",
};

/** La práctica sin cámara: nunca se ve a una persona. */
export const capture: CaptureSettings = {
  before: [{ wait: 3000 }, { click: /pelear/i }, { wait: 6000 }, { click: /practicar sin cámara/i }, { wait: 9000 }],
  steps: [{ wait: 6000 }, { shot: true }, { wait: 9000 }, { shot: true }],
};
