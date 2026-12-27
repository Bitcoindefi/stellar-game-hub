import type { GameManifest } from "./types";

/**
 * Juegos de prueba, sólo para verificar el hub en local. Entran al catálogo
 * si el build se hace con `NEXT_PUBLIC_SGH_DEV_GAMES=1`; en Vercel esa
 * variable no existe, así que producción nunca los muestra.
 *
 * "_savecheck" (public/games/_savecheck/) prueba si un build alojado puede
 * guardar: escribe y lee localStorage e IndexedDB adentro del iframe del hub.
 * Con `NEXT_PUBLIC_GAMES_ORIGIN` tiene que guardar; sin la variable corre con
 * origen opaco y tiene que avisar que no puede, sin romper nada.
 *
 * "_diario" (public/games/_diario/) habla el protocolo de partidas verificadas
 * (docs/verified-runs.md) sin nada más: sirve para probar el Desafío diario con
 * el arcade falso, y es el juego del día si 2048 no está habilitado.
 */
export const DEV_GAMES_ENABLED = process.env.NEXT_PUBLIC_SGH_DEV_GAMES === "1";

const REPO = "https://github.com/Bitcoindefi/stellar-game-hub";

const saveCheck: GameManifest = {
  id: "_savecheck",
  title: "Prueba de guardado",
  tagline: "Prueba si un build alojado puede guardar partidas.",
  description:
    "Página de prueba del hub: escribe y vuelve a leer un contador en localStorage y en IndexedDB adentro del iframe. Sirve para comprobar el origen de juegos separado. No es un juego.",
  genres: ["Casual"],
  entry: "/games/_savecheck/index.html",
  controls: "No tiene controles: muestra el resultado apenas carga.",
  orientation: "any",
  author: { name: "Stellar Game Hub", url: REPO },
  license: "MIT",
  licenseUrl: `${REPO}/blob/main/LICENSE`,
  repoUrl: REPO,
  origin: "original",
  openSource: {
    holder: "Stellar Game Hub",
    upstreamUrl: REPO,
    codeLicense: "MIT",
    licenseTextUrl: `${REPO}/blob/main/LICENSE`,
    assetsLicense: "Sin assets",
    sourceUrl: `${REPO}/tree/main/public/games/_savecheck`,
  },
  sdk: false,
  achievements: [],
  cover: { from: "#0b1220", to: "#38bdf8", glyph: "grid" },
};

const dailyCheck: GameManifest = {
  ...saveCheck,
  id: "_diario",
  title: "Prueba del Desafío diario",
  tagline: "Prueba el protocolo de partidas verificadas.",
  description: "Página de prueba del hub: recibe el tablero del día o una repetición, y manda la partida. No es un juego.",
  entry: "/games/_diario/index.html",
  controls: "Flechas para mover, o los botones de abajo.",
  openSource: { ...saveCheck.openSource!, sourceUrl: `${REPO}/tree/main/public/games/_diario` },
  sdk: true,
  hostedSdk: true,
  cover: { from: "#edc22e", to: "#f65e3b", glyph: "grid" },
};

export const devGames: GameManifest[] = DEV_GAMES_ENABLED ? [saveCheck, dailyCheck] : [];

/** Sus textos en inglés (ver i18n.ts). Vacío si los juegos de prueba no están. */
export const DEV_GAMES_EN: Record<string, { tagline: string; description: string; controls?: string }> = DEV_GAMES_ENABLED
  ? {
      _savecheck: {
        tagline: "Checks whether a hosted build can save games.",
        description:
          "A hub test page: it writes and reads back a counter in localStorage and IndexedDB inside the iframe. It checks the separate games origin. It isn't a game.",
        controls: "No controls: it shows the result as soon as it loads.",
      },
      _diario: {
        tagline: "Checks the verified runs protocol.",
        description: "A hub test page: it gets the board of the day or a replay, and sends the run back. It isn't a game.",
        controls: "Arrow keys to move, or the buttons below.",
      },
    }
  : {};
