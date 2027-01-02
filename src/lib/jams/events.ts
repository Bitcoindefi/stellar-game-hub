import type { Locale } from "@/lib/i18n/config";

/**
 * Game jams y hackathons donde presentar un juego. Son datos a mano: cada uno se
 * leyó en la página del evento, y `pnpm check:jams` vuelve a comparar las fechas.
 * Los que terminan dejan de mostrarse solos (ver when.ts), así que una lista sin
 * mantener se vacía, pero nunca ofrece algo que ya cerró.
 */

export const JAM_KINDS = ["jam", "hackathon"] as const;
export type JamKind = (typeof JAM_KINDS)[number];

/**
 * Qué dicen sus reglas de la IA. `required`: hay que usarla. `allowed`: se puede.
 * `code-only`: no en el arte ni el audio. `banned`: nada generado. Sin el dato
 * confirmado en sus reglas, no se pone.
 */
export type AiRule = "required" | "allowed" | "code-only" | "banned";

type Both = Record<Locale, string>;

export type Jam = {
  id: string;
  name: string;
  kind: JamKind;
  host: string;
  /** La página del evento, donde están las reglas y la inscripción. */
  url: string;
  /**
   * Cuándo se puede entregar, en UTC. Con sólo la fecha, el evento dura días
   * enteros y cada lugar pone su hora.
   */
  starts: string;
  ends: string;
  about: Both;
  /** Dónde, si no es en línea. */
  place?: Both;
  prize?: Both;
  ai?: AiRule;
  /** Pide o prefiere un juego que ande en el navegador, como los del hub. */
  web?: true;
};

/** Los que se hacen siempre, y todavía no dijeron su próxima fecha. */
export type PendingJam = Pick<Jam, "id" | "name" | "kind" | "host" | "url" | "about" | "ai" | "web"> & { usually: Both };

/** Cuándo se leyeron todos por última vez. */
export const JAMS_CHECKED_ON = "2027-01-01";

export const JAMS: readonly Jam[] = [
  {
    id: "ai-browser-game-jam-6",
    name: "AI Browser Game Jam 6",
    kind: "jam",
    host: "Focaccai",
    url: "https://itch.io/jam/ai-jam-6",
    starts: "2026-12-19T04:00:00Z",
    ends: "2027-01-04T04:00:00Z",
    about: {
      es: "Juegos gratis que se abren en el navegador, hechos en su mayor parte con IA. Solo o en equipo.",
      en: "Free games that open in the browser, made mostly with AI. Solo or as a team.",
    },
    prize: { es: "5 premios de US$100", en: "5 prizes of $100" },
    ai: "required",
    web: true,
  },
  {
    id: "cloud9-jetbrains-2026",
    name: "Sky's The Limit",
    kind: "hackathon",
    host: "Cloud9 x JetBrains",
    url: "https://cloud9.devpost.com/",
    starts: "2026-11-17",
    ends: "2027-01-12T19:00:00Z",
    about: {
      es: "Herramientas para VALORANT y League of Legends, o un minijuego para eventos, con algún producto de JetBrains. Para mayores de edad.",
      en: "Tools for VALORANT and League of Legends, or an event mini-game, built with a JetBrains product. Adults only.",
    },
    prize: { es: "US$25.000", en: "$25,000" },
    ai: "allowed",
  },
  {
    id: "ka-mas-jam",
    name: "KA-Mas Jam",
    kind: "jam",
    host: "KAPLAY",
    url: "https://itch.io/jam/kamas-jam",
    starts: "2026-12-25T12:00:00Z",
    ends: "2027-01-15T12:00:00Z",
    about: {
      es: "La jam de invierno de KAPLAY, una librería de JavaScript para juegos web. El juego se hace con ella y desde cero.",
      en: "The winter jam of KAPLAY, a JavaScript library for web games. The game is made with it and from scratch.",
    },
    ai: "banned",
    web: true,
  },
  {
    id: "tripothon-chapter-zero",
    name: "Tripothon: Chapter Zero",
    kind: "jam",
    host: "Tripo",
    url: "https://itch.io/jam/tripo-game-jam-chapter-zero",
    starts: "2026-12-31T16:00:01Z",
    ends: "2027-01-31T15:59:59Z",
    about: {
      es: "El comienzo de un juego, de 3 a 5 minutos, con modelos 3D hechos en Tripo. Prefieren que ande en el navegador.",
      en: "The opening of a game, 3 to 5 minutes long, with 3D models made in Tripo. They prefer it to run in the browser.",
    },
    prize: { es: "Más de US$100.000 en total", en: "Over $100,000 in total" },
    ai: "required",
    web: true,
  },
  {
    id: "annual-jam-2027",
    name: "2027 Annual Jam",
    kind: "jam",
    host: "Infiland",
    url: "https://itch.io/jam/2027-annual-jam",
    starts: "2026-12-31T23:00:00Z",
    ends: "2027-12-31T22:59:59Z",
    about: {
      es: "Un juego hecho durante 2027, sin tema ni apuro. Pide un diario de desarrollo y decir qué IA usaste.",
      en: "One game made during 2027, with no theme and no rush. It asks for a devlog and for the AI tools you used.",
    },
    ai: "allowed",
  },
  {
    id: "checkpoint-1",
    name: "Checkpoint 1: Games for Good",
    kind: "hackathon",
    host: "Checkpoint",
    url: "https://checkpoint-1.devpost.com/",
    starts: "2027-01-08T12:00:00Z",
    ends: "2027-01-10T12:00:00Z",
    about: {
      es: "48 horas para un juego que le sirva a alguien. Para chicos de 13 a 18 años, con permiso de un adulto responsable.",
      en: "48 hours for a game that helps someone. For ages 13 to 18, with a parent or guardian's permission.",
    },
    prize: { es: "Premios en especie", en: "Prizes in kind" },
  },
  {
    id: "godot-wild-jam-101",
    name: "Godot Wild Jam #101",
    kind: "jam",
    host: "Godot Wild Jam",
    url: "https://itch.io/jam/godot-wild-jam-101",
    starts: "2027-01-08T21:00:00Z",
    ends: "2027-01-17T21:00:00Z",
    about: {
      es: "La jam mensual de Godot: empieza el segundo viernes de cada mes y dura nueve días.",
      en: "Godot's monthly jam: it starts on the second Friday of every month and lasts nine days.",
    },
    ai: "banned",
  },
  {
    id: "queble-jam-2027",
    name: "Queble's Jam 2027",
    kind: "jam",
    host: "Queble",
    url: "https://itch.io/jam/quebles-jam-2027",
    starts: "2027-01-09T20:00:00Z",
    ends: "2027-01-17T20:00:00Z",
    about: {
      es: "Una semana, con premios hasta el quinto puesto y un paquete de recursos para los diez primeros equipos.",
      en: "One week, with prizes down to fifth place and an asset membership for the top ten teams.",
    },
    prize: { es: "US$100 y más", en: "$100 and more" },
    ai: "banned",
  },
  {
    id: "visionpsy",
    name: "VisionPsy: Build Agents That See",
    kind: "hackathon",
    host: "QVAC, Tether",
    url: "https://dorahacks.io/hackathon/visionpsy",
    starts: "2027-01-11T12:00:00Z",
    ends: "2027-01-17T16:00:00Z",
    about: {
      es: "Una semana con VisionPsy2, un modelo que entiende imágenes. Una de las tres categorías es de juegos: adivinar la próxima jugada mirando la pantalla.",
      en: "A week with VisionPsy2, a model that understands images. One of its three tracks is about games: predicting the next move from a screenshot.",
    },
    prize: { es: "US$2.750", en: "$2,750" },
    ai: "required",
  },
  {
    id: "vibegame-1",
    name: "VibeGame: AI Game Jam #1",
    kind: "jam",
    host: "Vibe_On",
    url: "https://itch.io/jam/vibegame-ai-game-jam-1",
    starts: "2027-01-14T17:00:00Z",
    ends: "2027-01-17T17:00:00Z",
    about: {
      es: "Tres días para terminar un juego chico, con la IA que quieras o sin ella. Equipos de hasta tres.",
      en: "Three days to finish a small game, with any AI you like or none. Teams of up to three.",
    },
    ai: "allowed",
  },
  {
    id: "defold-gamemaker-jam",
    name: "Defold + GameMaker Jam",
    kind: "jam",
    host: "Defold, GameMaker",
    url: "https://itch.io/jam/defold-gamemaker-jam",
    starts: "2027-01-18T12:00:00Z",
    ends: "2027-01-31T22:59:59Z",
    about: {
      es: "Dos semanas con uno de los dos motores. Prefieren que el juego ande en el navegador.",
      en: "Two weeks with either engine. They prefer a game that runs in the browser.",
    },
    prize: { es: "Con premios", en: "With prizes" },
    ai: "code-only",
    web: true,
  },
  {
    id: "global-game-jam-2027",
    name: "Global Game Jam 2027",
    kind: "jam",
    host: "Global Game Jam",
    url: "https://globalgamejam.org/",
    starts: "2027-01-25",
    ends: "2027-01-31",
    about: {
      es: "La más grande del mundo. Cada sede elige sus 48 horas de esa semana; en la Argentina hay en Córdoba, Salta, Rosario y La Plata, entre otras.",
      en: "The biggest one in the world. Each site picks its own 48 hours within that week, in hundreds of cities.",
    },
    place: { es: "En cientos de ciudades", en: "In hundreds of cities" },
  },
  {
    id: "cordoba-game-jam-2027",
    name: "Córdoba Game Jam 2027",
    kind: "jam",
    host: "VICO",
    url: "https://cordobagamejam.com.ar/",
    starts: "2027-01-29",
    ends: "2027-01-31",
    about: {
      es: "La sede cordobesa de la Global Game Jam: 48 horas para hacer un videojuego, un juego de mesa o hardware. Gratis, con cupo y para mayores de 18.",
      en: "The Global Game Jam site in Córdoba: 48 hours for a video game, a board game or hardware. Free, limited places, 18 and over.",
    },
    place: { es: "Universidad Católica de Córdoba, Argentina", en: "Universidad Católica de Córdoba, Argentina" },
  },
  {
    id: "slapjam-5",
    name: "Slapjam #5",
    kind: "jam",
    host: "Slapjam",
    url: "https://itch.io/jam/slapjam-ai-5",
    starts: "2027-01-29T15:00:00Z",
    ends: "2027-01-31T15:00:00Z",
    about: {
      es: "48 horas para un juego de celular, vertical y en el navegador, hecho con herramientas de IA.",
      en: "48 hours for a portrait phone game that runs in the browser, made with AI tools.",
    },
    prize: { es: "US$500", en: "$500" },
    ai: "required",
    web: true,
  },
  {
    id: "games-for-blind-gamers-6",
    name: "Games for Blind Gamers 6",
    kind: "jam",
    host: "Games for Blind Gamers",
    url: "https://itch.io/jam/games-for-blind-gamers-6",
    starts: "2027-02-05T06:00:00Z",
    ends: "2027-03-08T06:00:00Z",
    about: {
      es: "Un mes tranquilo para hacer un juego que también pueda jugar una persona ciega.",
      en: "A calm month to make a game that blind people can play too.",
    },
    ai: "banned",
  },
  {
    id: "brackeys-2027-1",
    name: "Brackeys Game Jam 2027.1",
    kind: "jam",
    host: "Brackeys",
    url: "https://itch.io/jam/brackeys-17",
    starts: "2027-02-14T11:00:00Z",
    ends: "2027-02-21T11:00:00Z",
    about: {
      es: "Una semana, dos veces por año, y una de las más concurridas. Buena para la primera vez.",
      en: "One week, twice a year, and one of the busiest. A good first one.",
    },
  },
  {
    id: "gamedevjs-2027",
    name: "Gamedev.js Jam 2027",
    kind: "jam",
    host: "Enclave Games",
    url: "https://itch.io/jam/gamedevjs-2027",
    starts: "2027-04-13T15:00:00Z",
    ends: "2027-04-26T15:00:00Z",
    about: {
      es: "Trece días para un juego web en HTML5, el mismo formato que usa el hub.",
      en: "Thirteen days for an HTML5 web game, the same format the hub uses.",
    },
    prize: { es: "Con premios", en: "With prizes" },
    ai: "allowed",
    web: true,
  },
  {
    id: "gmtk-2027",
    name: "GMTK Game Jam 2027",
    kind: "jam",
    host: "Game Maker's Toolkit",
    url: "https://itch.io/jam/gmtk-2027",
    starts: "2027-08-11T17:00:00Z",
    ends: "2027-08-15T17:00:00Z",
    about: {
      es: "Cuatro días y miles de juegos. El mejor lugar para que alguien desconocido juegue el tuyo.",
      en: "Four days and thousands of games. The best place to have a stranger play yours.",
    },
    ai: "code-only",
  },
];

export const PENDING_JAMS: readonly PendingJam[] = [
  {
    id: "stellar-hacks",
    name: "Stellar Hacks",
    kind: "hackathon",
    host: "Stellar Development Foundation",
    url: "https://stellarlight.xyz/hackathons",
    about: {
      es: "Los hackathons de Stellar. Uno de ellos, ZK Gaming, fue sólo de juegos: sus ganadores están en el hub.",
      en: "Stellar's hackathons. One of them, ZK Gaming, was only for games: its winners are in the hub.",
    },
    usually: { es: "Varios por año", en: "Several a year" },
  },
  {
    id: "ludum-dare-61",
    name: "Ludum Dare 61",
    kind: "jam",
    host: "Ludum Dare",
    url: "https://ldjam.com/",
    about: {
      es: "Una de las más viejas: 48 o 72 horas alrededor de un tema, desde 2002.",
      en: "One of the oldest: 48 or 72 hours around one theme, since 2002.",
    },
    usually: { es: "Abril y octubre", en: "April and October" },
  },
  {
    id: "js13kgames",
    name: "js13kGames",
    kind: "jam",
    host: "js13kGames",
    url: "https://js13kgames.com/",
    about: {
      es: "Un juego web entero en 13 kilobytes.",
      en: "A whole web game in 13 kilobytes.",
    },
    usually: { es: "Del 13 de agosto al 13 de septiembre", en: "August 13 to September 13" },
    web: true,
  },
];
