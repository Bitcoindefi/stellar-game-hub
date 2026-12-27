import type { CaptureSettings, GameManifest, GameText } from "../types";

const UPSTREAM = { repo: "https://github.com/Neverball/neverball", commit: "201c506b5c35ed8697c332d8424fb171f261a4a9" };

export const game: GameManifest = {
  id: "neverball",
  title: "Neverball",
  tagline: "Incliná el piso y llevá la bola hasta la meta.",
  description:
    "No movés la bola: inclinás el nivel entero. Juntá monedas para abrir la salida y llegá antes de que se acabe el tiempo, sin caerte por los bordes. Trae 75 niveles en 3D, en tres conjuntos: Easy, Medium y Hard. Cada conjunto arranca en su primer nivel, y los demás se abren a medida que ganás. También está Neverputt, un minigolf de 18 hoyos. Es el build web oficial del proyecto Neverball, con los niveles compilados por el hub.",
  genres: ["Arcade", "Puzzle"],
  entry: "/games/neverball/index.html",
  controls: "Mouse para inclinar el piso; en el celular, deslizá el dedo. Clic o toque en los menús, Escape para pausar.",
  orientation: "landscape",
  touch: "yes",
  author: { name: "Neverball", url: "https://neverball.org" },
  license: "GPL-3.0",
  licenseUrl: `${UPSTREAM.repo}/blob/${UPSTREAM.commit}/LICENSE.md`,
  repoUrl: UPSTREAM.repo,
  websiteUrl: "https://neverball.org",
  origin: "third-party",
  openSource: {
    holder: "Robert Kooima y los colaboradores de Neverball",
    upstreamUrl: UPSTREAM.repo,
    commit: UPSTREAM.commit,
    codeLicense: "GPL-3.0",
    codeLicenseNote:
      "Neverball es GPL-2.0-or-later, pero share/ease.c es GPLv3: el build que sirve el hub, que lo incluye, se distribuye bajo la GPLv3.",
    licenseTextUrl: "/games/neverball/doc/legal/license-GPL-3.0.txt",
    assetsLicense: "GPL-2.0-or-later (fuentes DejaVu y WenQuanYi con sus licencias, ver doc/legal)",
    assetsLicenseUrl: "/games/neverball/LICENSE.txt",
    sourceUrl: `${UPSTREAM.repo}/tree/${UPSTREAM.commit}`,
    buildScriptsUrl: "/games/neverball/UPSTREAM.txt",
  },
  sdk: false,
  achievements: [],
  cover: { from: "#0c1445", to: "#f59e0b", glyph: "dash" },
};

/** Sus textos en inglés. */
export const en: GameText = {
  tagline: "Tilt the floor and roll the ball to the goal.",
  holder: "Robert Kooima and the Neverball contributors",
  assetsLicense: "GPL-2.0-or-later (DejaVu and WenQuanYi fonts under their own licenses, see doc/legal)",
  codeLicenseNote:
    "Neverball is GPL-2.0-or-later, but share/ease.c is GPLv3: the build the hub serves includes it, so it is distributed under the GPLv3.",
  description:
    "You don't move the ball: you tilt the whole level. Collect coins to open the exit and get there before time runs out, without falling off the edges. It comes with 75 3D levels, in three sets: Easy, Medium and Hard. Each set starts at its first level, and the rest open as you win. There's also Neverputt, an 18-hole minigolf course. It's the official web build of the Neverball project, with the levels compiled by the hub.",
  controls: "Mouse to tilt the floor; on a phone, swipe. Click or tap in the menus, Escape to pause.",
};

/**
 * Ojo: el menú muestra abajo una frase al azar, y alguna nombra otro juego
 * ("Not compatible with Minecraft"). Una captura de la tienda no puede nombrar
 * una marca ajena: si sale una así, repetir la captura o tapar esa franja (las
 * de 2026-12-18 se taparon con la franja de arriba, espejada).
 */
export const capture: CaptureSettings = {
  // El lanzador HTML, antes de la primera captura. Estos pasos llegan al menú; las capturas publicadas son de una
  // partida de verdad en el primer nivel de Easy.
  before: [{ click: /^play now$/i }, { wait: 35000 }],
  steps: [{ wait: 10000 }, { shot: true }],
};
