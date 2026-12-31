import type { Locale } from "@/lib/i18n/config";

/**
 * Qué se hace en cada juego, en tres frases: lo primero, lo que lo complica y
 * en qué termina. Es lo que alguien le contaría a otro, no un resumen de
 * funciones. Un juego sin las suyas muestra su descripción.
 */
const GIST: Record<string, Record<Locale, [string, string, string]>> = {
  "human-vs-bots": {
    es: ["Descubrís una isla caminándola.", "Fundás ciudades, investigás y peleás por turnos.", "Del otro lado hay una máquina que quiere lo mismo que vos."],
    en: ["Walk an island to find out what's on it.", "Found cities, research and fight, one turn at a time.", "On the other side there's a machine that wants the same thing."],
  },
  "space-tokens": {
    es: ["Bajás del mapa de la galaxia a volar al ras del suelo, sin cortes.", "Levantás animales y plantas con un rayo, y los entregás en los pueblos.", "Los planetas son los de la NASA. Los vecinos, no."],
    en: ["Dive from the galaxy map to skimming the ground, without a cut.", "Lift animals and plants with a beam, and deliver them to the villages.", "The planets are NASA's. The neighbours aren't."],
  },
  martiall: {
    es: ["Te parás a dos metros de la cámara.", "Tirás el golpe cuando su dibujo entra en el círculo.", "Cuando ataca el otro, te cubrís o esquivás."],
    en: ["Stand two metres from the camera.", "Throw each move when its picture reaches the circle.", "When the other one attacks, cover up or dodge."],
  },
  "2048": {
    es: ["Deslizás el tablero entero para un lado.", "Dos fichas iguales se hacen una, que vale el doble.", "Cuando no entra una más, se terminó."],
    en: ["Slide the whole board to one side.", "Two matching tiles become one, worth double.", "When not one more fits, it's over."],
  },
  apagon: {
    es: ["Tocás una ventana y cambia ella, y también las de al lado.", "Apagás el edificio entero con la menor cantidad de toques.", "Cuando no queda ninguna prendida, salen las estrellas."],
    en: ["Press a window: it flips, and so do the ones next to it.", "Turn off the whole building with the fewest presses.", "Once none of them is on, the stars come out."],
  },
  panal: {
    es: ["Girás un hexágono con dos teclas.", "Tres del mismo color se tocan y desaparecen.", "Los bloques vienen cada vez más rápido."],
    en: ["Spin a hexagon with two keys.", "Three of a color touch and they're gone.", "The blocks keep coming faster."],
  },
  "cuatro-en-linea": {
    es: ["Soltás una ficha y cae hasta el fondo.", "Tapás la del otro antes de armar la tuya.", "Contra la máquina, o con alguien al lado."],
    en: ["Drop a disc and watch it fall to the bottom.", "Block theirs before you build yours.", "Against the machine, or whoever is next to you."],
  },
  rompecabezas: {
    es: ["Elegís uno de cuarenta.", "Lo sacás pensando: siempre hay una solución.", "Pedís otro tablero, y es nuevo."],
    en: ["Pick one out of forty.", "Think it through: there's always a solution.", "Ask for another board, and it's a fresh one."],
  },
  "a-dark-room": {
    es: ["Prendés un fuego.", "Alguien se acerca a calentarse.", "El resto conviene no saberlo."],
    en: ["Light a fire.", "Somebody comes in to warm up.", "The rest is better left unsaid."],
  },
  evolve: {
    es: ["Arrancás siendo una célula.", "Te convertís en una especie, y la especie en un pueblo.", "Mucho después, mirás el espacio y también lo querés."],
    en: ["Start out as a cell.", "Become a species, and the species becomes a people.", "Much later you look up at space, and want that too."],
  },
  "particle-clicker": {
    es: ["Le das clic a un detector de partículas.", "Con los datos investigás descubrimientos de verdad.", "Contratás gente para que junte datos por vos."],
    en: ["Click a particle detector.", "Turn the data into real discoveries.", "Hire people to collect it for you."],
  },
  neverball: {
    es: ["No movés la bola: inclinás el piso.", "Juntás monedas hasta que se abre la salida.", "Llegás antes que el reloj, sin caerte."],
    en: ["You don't move the ball. You tilt the floor.", "Grab coins until the exit opens.", "Beat the clock without falling off."],
  },
  "hex-a-hop": {
    es: ["Saltás de baldosa en baldosa.", "La verde se rompe cuando te vas.", "Rompelas todas sin quedarte encerrado."],
    en: ["Hop from tile to tile.", "The green ones break when you leave.", "Break them all without trapping yourself."],
  },
  pingus: {
    es: ["Los pingüinos caminan y no miran por dónde.", "Vos repartís tareas: cavar, hacer un puente, frenar al resto.", "Hay que salvar a los que pide el nivel."],
    en: ["The penguins walk and never look where.", "You hand out jobs: dig, build a bridge, hold the others back.", "Save as many as the level asks for."],
  },
  passage: {
    es: ["Caminás para la derecha.", "Envejecés mientras caminás.", "A los cinco minutos se termina."],
    en: ["Walk to the right.", "Grow old while you walk.", "Five minutes later, it ends."],
  },
  runa: {
    es: ["Escribís las reglas y tu héroe las sigue.", "O salís a caminar el reino, ahora en 3D.", "En la sala entran hasta ocho, y a cualquiera se lo puede desafiar."],
    en: ["Write the rules and your hero follows them.", "Or go out and walk the kingdom, now in 3D.", "Up to eight share the room, and you can challenge any of them."],
  },
  katsociety: {
    es: ["Cuidás a un gatito de papel.", "Le decorás la casa, plantás y pescás.", "Visitás a los vecinos del barrio."],
    en: ["Look after a paper kitten.", "Decorate its house, plant and fish.", "Drop by the neighbours."],
  },
};

export const gistIds = Object.keys(GIST);

export function gistOf(id: string, lang: Locale): string[] | null {
  return Object.hasOwn(GIST, id) ? GIST[id][lang] : null;
}
