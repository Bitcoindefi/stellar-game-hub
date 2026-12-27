import type { CaptureSettings, GameManifest, GameText } from "../types";

/**
 * Space Tokens. Va en Juegos: el build no trae wallet ni llamadas a una
 * cadena; sólo puntajes al hub. Revisado en su código el 2026-12-18.
 */
export const game: GameManifest = {
  id: "space-tokens",
  title: "Space Tokens",
  tagline: "Explorá exoplanetas reales de la NASA y hacé contacto con civilizaciones alienígenas.",
  description:
    "Exploración espacial en 3D: piloteás tu nave y bajás sin cortes desde el mapa de la galaxia hasta volar al ras de cada planeta. Sobrevolás mundos vivos, de lava, de hielo y gigantes de gas con tormentas; levantás animales y plantas con el rayo, los llevás en la bodega y los entregás o vendés en los pueblos que te hacen encargos. También cambiás mundos: pintás el clima volando al ras, plantás, sumás animales hasta armar un vergel que se sostiene solo y fundás colonias que producen. Las estrellas y los planetas son los reales de Kepler y TESS: al escanearlos ves qué dice la NASA de cada uno. En el mapa hay civilizaciones inventadas con fronteras en disputa: aceptás encargos de sus embajadores, sellás pactos y mediás treguas. Cerca de las fronteras puede haber incursiones cortas de corsarios: siempre se avisan antes de saltar y se pueden apagar. Los datos de los planetas son los reales de la NASA; las civilizaciones y la vida de cada mundo son ficción. Nació como demo de la charla \"De la idea al MVP con IA\" y es una remake del proyecto de NASA Space Apps.",
  // Exploración y diplomacia primero; el combate volvió el 22/12/2026 como
  // incursiones opcionales (README de leocagli/spacetokens-3d).
  genres: ["Exploración", "Estrategia", "Educativo"],
  // En el deploy de hoy la raíz es una portada ("Iniciar juego") y el juego
  // vive en /juego. El README del repo ya dice que /juego va a redirigir a
  // la raíz conservando la query: si pasa, este link sigue andando.
  entry: "https://spacetokens.vercel.app/?lang=es",
  takesLang: true,
  controls:
    "WASD o flechas para volar y Shift para el turbo. La rueda, las teclas + y - o dos dedos acercan y alejan: del mapa de la galaxia al sistema, a la órbita y al vuelo bajo. Sobre un planeta, mantené Espacio para usar la herramienta elegida: 1 es el rayo, 2 el escáner y 3 el clima. M abre el mapa, C centra la nave y N silencia. En el mapa, tocá una estrella para verla y otra vez para saltar. Si hay corsarios, Espacio o clic dispara. En celular todo está en la cabina: los botones + y - acercan y alejan y el botón grande usa la herramienta.",
  orientation: "any",
  author: { name: "Bitcoindefi", url: "https://github.com/Bitcoindefi" },
  license: "Sin licencia publicada",
  websiteUrl: "https://spacetokens.vercel.app",
  origin: "original",
  source: "NASA Space Apps",
  // Reporta el puntaje de explorador y los logros (src/hub.ts en su repo).
  sdk: true,
  maxScore: 500_000,
  achievements: [
    { id: "firstConfirmed", title: "Primer planeta confirmado", description: "Escaneaste tu primer planeta confirmado." },
    // El id quedó del modo con combate; en el juego hoy es "Primer contacto".
    { id: "firstRescue", title: "Primer contacto", description: "Abriste relaciones diplomáticas con una civilización." },
    { id: "fiveTokens", title: "Coleccionista", description: "Juntaste 5 tokens de descubrimiento." },
    { id: "allFp", title: "Cazador de falsos positivos", description: "Revisaste todos los falsos positivos del mapa." },
    { id: "firstCatalog", title: "Cartógrafo", description: "Catalogaste un sistema completo." },
    { id: "firstColony", title: "Primera colonia", description: "Fundaste una colonia." },
  ],
  cover: { from: "#05060f", to: "#4f46e5", glyph: "ship" },
};

/** Sus textos en inglés. */
export const en: GameText = {
  tagline: "Explore real NASA exoplanets and make contact with alien civilizations.",
  description:
    "3D space exploration: you pilot your ship and go down without a cut from the galaxy map to flying low over each planet. You fly over living worlds, lava, ice and gas giants with storms; you lift animals and plants with the beam, carry them in the hold and deliver or sell them in the villages that give you errands. You can change worlds too: paint the climate as you fly low, plant, add animals until a garden sustains itself, and found colonies that produce goods. The stars and planets are the real ones from Kepler and TESS: scan them to find out what NASA says about each one. The map holds made-up civilizations with disputed borders: take on their ambassadors' errands, seal pacts and broker truces. Near the borders there can be short corsair raids: you're always warned before the jump and you can turn them off. The planets' data is NASA's real data; the civilizations and the life on each world are fiction. It began as the demo for the talk \"From idea to MVP with AI\" and is a remake of the NASA Space Apps project.",
  controls:
    "WASD or arrows to fly and Shift for boost. The wheel, the + and - keys or two fingers zoom in and out: from the galaxy map to the system, to orbit and to low flight. Over a planet, hold Space to use the chosen tool: 1 is the beam, 2 the scanner and 3 the climate. M opens the map, C centers the ship and N mutes. On the map, tap a star to see it and again to jump. If there are corsairs, Space or click fires. On a phone everything is in the cockpit: the + and - buttons zoom in and out and the big button uses the tool.",
  achievements: {
    firstConfirmed: { title: "First confirmed planet", description: "You scanned your first confirmed planet." },
    firstRescue: { title: "First contact", description: "You opened diplomatic relations with a civilization." },
    fiveTokens: { title: "Collector", description: "You gathered 5 discovery tokens." },
    allFp: { title: "False-positive hunter", description: "You checked every false positive on the map." },
    firstCatalog: { title: "Cartographer", description: "You catalogued a whole system." },
    firstColony: { title: "First colony", description: "You founded a colony." },
  },
};

/** El título es la portada; después, el planeta desde la órbita y el vuelo bajo. */
export const capture: CaptureSettings = {
  steps: [{ click: /^(volar|jugar|continuar)$/i }, { wait: 14_000 }, { shot: true }, { hold: ["+", 2500] }, { wait: 6000 }, { hold: ["w", 2500] }, { wait: 1500 }, { shot: true }],
};
