/*
 * Los rompecabezas en español e inglés: nombre, una línea para elegir, cómo se
 * juega y qué hace cada botón del mouse. Lo suma Stellar Game Hub (MIT, como la
 * colección). El hub manda el idioma de su página en ?lang=; el índice se lo
 * pasa a cada rompecabezas. Sin eso, vale el del navegador.
 *
 * modes: lo que hace cada toque, en orden: [botón, español, inglés], donde el
 * botón es el del mouse (0 izquierdo, 1 medio, 2 derecho). El primero es el
 * toque común y el segundo, el toque largo. Sin modes, hay una sola acción.
 * keys: los números o letras que se escriben en el tablero.
 */
window.HubPuzzles = (function () {
  "use strict";

  // El manual vuelve sin ?lang=: por eso el último idioma queda anotado.
  var asked = new URLSearchParams(location.search).get("lang");
  try {
    if (asked) localStorage.setItem("idioma", asked);
    else asked = localStorage.getItem("idioma");
  } catch { /* sin storage, vale el del navegador */ }
  asked = asked || navigator.language || "en";
  var lang = asked.toLowerCase().indexOf("es") === 0 ? "es" : "en";

  var PENCIL = [[0, "Número", "Number"], [2, "Anotación", "Pencil mark"]];

  var list = {
    mines: {
      es: ["Buscaminas", "Abrí todo sin pisar una mina.", "Cada número dice cuántas minas hay en las casillas de alrededor. Abrí todas las que no tengan mina y marcá con una bandera las que sí. La primera que abrís nunca tiene mina. Si un número ya tiene todas sus banderas, tocalo y se abre lo que queda alrededor."],
      en: ["Mines", "Open everything except the mines."],
      modes: [[0, "Abrir", "Open"], [2, "Bandera", "Flag"]],
    },
    solo: {
      es: ["Sudoku", "Un número por casilla, sin repetir.", "Completá la grilla para que cada fila, cada columna y cada bloque tenga todos los números una sola vez. Elegí una casilla y después el número. Con las anotaciones guardás los números posibles."],
      en: ["Solo", "The number grid you know: no repeats."],
      modes: PENCIL,
      keys: "digits",
    },
    bridges: {
      es: ["Puentes", "Uní todas las islas con puentes.", "El número de cada isla dice cuántos puentes salen de ella. Entre dos islas puede haber uno o dos, siempre en línea recta y sin cruzarse, y al final todas tienen que quedar unidas. Arrastrá de una isla a la otra para poner un puente; otra vez para el segundo, y otra para sacarlos. Tocá una isla para marcarla como terminada."],
      en: ["Bridges", "Link every island with bridges."],
      modes: [[0, "Puente", "Bridge"], [2, "Sin puente", "No bridge"]],
    },
    net: {
      es: ["Red", "Girá los cables hasta conectar todo.", "Girá las piezas para que todas queden unidas en una sola red, sin vueltas cerradas. Lo que ya está conectado con el centro se ilumina. Cuando una pieza esté bien, trabala para no girarla sin querer."],
      en: ["Net", "Turn the wires until it all connects."],
      modes: [[0, "Girar ↺", "Turn ↺"], [2, "Girar ↻", "Turn ↻"], [1, "Trabar", "Lock"]],
    },
    untangle: {
      es: ["Desenredar", "Mové los puntos hasta que nada se cruce.", "Arrastrá los puntos hasta que ninguna línea se cruce con otra. Siempre se puede."],
      en: ["Untangle", "Move the points until no lines cross."],
    },
    flood: {
      es: ["Inundar", "Pintá todo de un solo color.", "La mancha empieza arriba a la izquierda. Tocá un color y la mancha se pinta de ese color y suma lo que toca. Tenés que cubrir todo el tablero antes de quedarte sin jugadas."],
      en: ["Flood", "Turn the whole board one color."],
    },
    keen: {
      es: ["Cuentas", "Un cuadro de números con cuentas.", "Poné los números del 1 al tamaño de la grilla sin repetir en ninguna fila ni columna. Además, los números de cada zona marcada tienen que dar el resultado que se indica, con la cuenta que se indica."],
      en: ["Keen", "A number grid with sums to match."],
      modes: PENCIL,
      keys: "digits",
    },
    towers: {
      es: ["Torres", "Alturas que tapan a otras alturas.", "Cada número es la altura de una torre. No se repiten en ninguna fila ni columna. Los números del borde dicen cuántas torres se ven desde ahí: las altas tapan a las bajas que tienen detrás. Tocá una pista del borde para marcarla como lista."],
      en: ["Towers", "Tall towers hide the short ones."],
      modes: PENCIL,
      keys: "digits",
    },
    unequal: {
      es: ["Mayor y menor", "Números que respetan los signos.", "Poné los números del 1 al tamaño de la grilla sin repetir en ninguna fila ni columna. Donde hay un signo, el número del lado de la punta es el menor."],
      en: ["Unequal", "Numbers that obey the signs."],
      modes: PENCIL,
      keys: "digits",
    },
    filling: {
      es: ["Grupos", "Grupos de tantas casillas como su número.", "Completá la grilla para que cada grupo de números iguales tenga tantas casillas como dice el número: los 1 van solos, los 2 de a dos, los 3 de a tres. Elegí una casilla, o arrastrá para elegir varias, y después el número."],
      en: ["Filling", "Groups as big as their number."],
      keys: "digits",
    },
    undead: {
      es: ["Monstruos", "Fantasmas, vampiros, zombis y espejos.", "Poné un monstruo en cada casilla sin espejo. Los números del borde dicen cuántos se ven mirando desde ahí. Los zombis se ven siempre, los vampiros solo de frente y los fantasmas solo reflejados en un espejo. Arriba dice cuántos hay de cada uno."],
      en: ["Undead", "Ghosts, vampires, zombies and mirrors."],
      modes: [[0, "Monstruo", "Monster"], [2, "Anotación", "Pencil mark"]],
      keys: "monsters",
    },
    dominosa: {
      es: ["Dominó", "Encontrá dónde va cada ficha.", "Cubrí el tablero con fichas de dominó para que cada par de números aparezca una sola vez. Tocá entre dos números vecinos para poner o sacar una ficha. Si una se repite, se pone roja."],
      en: ["Dominosa", "Find where each domino goes."],
      modes: [[0, "Ficha", "Domino"], [2, "Separar", "Divider"]],
    },
    loopy: {
      es: ["Lazo", "Una sola vuelta alrededor de los números.", "Marcá los bordes de las casillas hasta formar una sola vuelta cerrada. Cada número dice cuántos de sus lados son parte de la vuelta."],
      en: ["Loopy", "One loop around the numbers."],
      modes: [[0, "Línea", "Line"], [2, "Descartar", "Rule out"]],
    },
    slant: {
      es: ["Diagonales", "Una diagonal por casilla, sin encerrar nada.", "Poné una diagonal en cada casilla. Cada número dice cuántas líneas llegan a ese punto, y ninguna puede formar una vuelta cerrada. Tocá otra vez para cambiarla o borrarla."],
      en: ["Slant", "One diagonal per square, no loops."],
      modes: [[0, "Diagonal \\", "Slant \\"], [2, "Diagonal /", "Slant /"]],
    },
    pearl: {
      es: ["Perlas", "Un recorrido cerrado que pasa por las perlas.", "Arrastrá por las casillas para dibujar una sola vuelta cerrada que pase por todas las perlas. En las negras el recorrido dobla, y sigue derecho en la casilla de antes y en la de después. En las blancas sigue derecho, y dobla justo antes o justo después."],
      en: ["Pearl", "One closed path through every pearl."],
      modes: [[0, "Recorrido", "Path"], [2, "Descartar", "Rule out"]],
    },
    rect: {
      es: ["Rectángulos", "Cortá el tablero en rectángulos.", "Dividí la grilla en rectángulos. Cada uno tiene que tener un solo número, que dice cuántas casillas ocupa. Arrastrá de una esquina a la otra para dibujarlo."],
      en: ["Rectangles", "Cut the board into rectangles."],
      modes: [[0, "Dibujar", "Draw"], [2, "Borrar", "Erase"]],
    },
    palisade: {
      es: ["Cercos", "Zonas iguales de grandes.", "Dibujá cercos para dividir el tablero en zonas del mismo tamaño, que se indica abajo. Cada número dice cuántos de sus lados tienen cerco."],
      en: ["Palisade", "Fence off areas of equal size."],
      modes: [[0, "Cerco", "Fence"], [2, "Descartar", "Rule out"]],
    },
    galaxies: {
      es: ["Galaxias", "Zonas que giran alrededor de un punto.", "Dividí el tablero en zonas, cada una con un solo punto justo en el centro. Si girás una zona media vuelta, tiene que quedar igual. Tocá los bordes para poner o sacar líneas; con la flecha, arrastrá desde un punto para anotar qué casillas son suyas."],
      en: ["Galaxies", "Areas that spin around a dot."],
      modes: [[0, "Línea", "Line"], [2, "Flecha", "Arrow"]],
    },
    tracks: {
      es: ["Vías", "Armá la vía de A a B.", "Completá la vía del tren de A a B sin que se cruce. Los números del borde dicen cuántas casillas con vía hay en cada fila y columna. Tocá el borde entre dos casillas para unirlas, o el centro de una para anotar que lleva vía."],
      en: ["Tracks", "Lay the track from A to B."],
      modes: [[0, "Vía", "Track"], [2, "Descartar", "Rule out"]],
    },
    mosaic: {
      es: ["Mosaico", "Pintá según los números de alrededor.", "Cada número dice cuántas casillas negras hay en el cuadrado de 3 por 3 que lo rodea, contando la suya. Tocá otra vez para cambiar el color o borrar, y arrastrá para pintar varias."],
      en: ["Mosaic", "Shade by the numbers around."],
      modes: [[0, "Negro", "Black"], [2, "Blanco", "White"]],
    },
    pattern: {
      es: ["Dibujo oculto", "Un nonograma: pintá y aparece el dibujo.", "Los números de cada fila y columna dicen cuántas casillas negras seguidas hay, en orden y separadas por al menos una blanca. Arrastrá para pintar varias de una vez."],
      en: ["Pattern", "A nonogram: shade the runs."],
      modes: [[0, "Negro", "Black"], [2, "Blanco", "White"], [1, "Borrar", "Clear"]],
    },
    unruly: {
      es: ["Blanco y negro", "Nunca tres iguales seguidas.", "Pintá todo de blanco o negro. No puede haber tres del mismo color seguidas en una fila ni en una columna, y en cada una tiene que haber la misma cantidad de blancas que de negras."],
      en: ["Unruly", "Never three in a row."],
      modes: [[0, "Negro", "Black"], [2, "Blanco", "White"], [1, "Borrar", "Clear"]],
    },
    range: {
      es: ["Miradores", "Cuántas casillas se ven desde cada número.", "Pintá algunas casillas de negro. Dos negras no pueden tocarse por un lado y las blancas tienen que quedar todas unidas. Cada número dice cuántas blancas se ven desde ahí en las cuatro direcciones, contando la suya."],
      en: ["Range", "How far can each number see?"],
      modes: [[0, "Negro", "Black"], [2, "Punto", "Dot"]],
    },
    singles: {
      es: ["Sin repetidos", "Tachá números hasta que no se repitan.", "Tachá casillas para que ningún número se repita en su fila ni en su columna. Dos tachadas no pueden tocarse por un lado y las que quedan tienen que estar todas unidas."],
      en: ["Singles", "Black out the repeats."],
      modes: [[0, "Tachar", "Black out"], [2, "Dejar", "Keep"]],
    },
    tents: {
      es: ["Carpas", "Una carpa al lado de cada árbol.", "Poné una carpa junto a cada árbol, al lado, arriba o abajo. Dos carpas no pueden tocarse, ni en diagonal. Los números del borde dicen cuántas hay en cada fila y columna."],
      en: ["Tents", "One tent next to every tree."],
      modes: [[0, "Carpa", "Tent"], [2, "Pasto", "Grass"]],
    },
    lightup: {
      es: ["Lamparitas", "Iluminá todo el cuarto.", "Poné lamparitas hasta iluminar todas las casillas blancas. Cada una alumbra su fila y su columna hasta una pared, y dos lamparitas no pueden alumbrarse entre sí. El número de una pared dice cuántas tiene pegadas."],
      en: ["Light Up", "Light the whole room."],
      modes: [[0, "Lamparita", "Bulb"], [2, "Descartar", "Rule out"]],
    },
    magnets: {
      es: ["Imanes", "Más y menos que no se tocan.", "En cada ficha va un imán, con un + y un −, o una pieza neutra. Dos + no pueden tocarse por un lado, y dos − tampoco. Los números del borde dicen cuántos + y cuántos − hay en cada fila y columna."],
      en: ["Magnets", "Plus and minus, never touching twins."],
      modes: [[0, "Imán", "Magnet"], [2, "Neutra", "Neutral"]],
    },
    map: {
      es: ["Mapa", "Cuatro colores, sin vecinos iguales.", "Pintá el mapa con cuatro colores para que dos zonas vecinas nunca tengan el mismo. Arrastrá desde una zona pintada hasta una vacía para copiar su color, y desde afuera del mapa para borrarla."],
      en: ["Map", "Four colors, no matching neighbors."],
      modes: [[0, "Pintar", "Color"], [2, "Anotar", "Note"]],
    },
    blackbox: {
      es: ["Caja negra", "Encontrá las bolas con rayos.", "Hay bolas escondidas. Tocá el borde para tirar un rayo: H es que pegó en una bola, R que rebotó y un número repetido muestra por dónde entró y por dónde salió. Marcá adentro dónde creés que están y, cuando las tengas todas, tocá el botón verde de la esquina."],
      en: ["Black Box", "Find the balls by firing beams."],
      modes: [[0, "Rayo o bola", "Beam or ball"], [2, "Trabar", "Lock"]],
    },
    fifteen: {
      es: ["Quince", "Ordená las fichas del 1 al 15.", "Deslizá las fichas hasta que queden en orden desde arriba a la izquierda, con el hueco abajo a la derecha. Tocá una ficha de la misma fila o columna que el hueco para moverla."],
      en: ["Fifteen", "Slide the tiles into order."],
    },
    sixteen: {
      es: ["Dieciséis", "Como el quince, pero sin hueco.", "Tocá las flechas del borde para correr una fila o una columna entera. La ficha que sale por un lado vuelve por el otro. Ordená los números desde arriba a la izquierda."],
      en: ["Sixteen", "Like Fifteen, with no gap."],
      modes: [[0, "Hacia ahí", "Push"], [2, "Al revés", "Pull"]],
    },
    twiddle: {
      es: ["Giros", "Ordená girando grupos de cuatro.", "Tocá el punto donde se juntan cuatro casillas para girarlas juntas. Ordená los números desde arriba a la izquierda."],
      en: ["Twiddle", "Sort by spinning groups of four."],
      modes: [[0, "Girar ↺", "Turn ↺"], [2, "Girar ↻", "Turn ↻"]],
    },
    netslide: {
      es: ["Red corrediza", "La red, pero corriendo filas enteras.", "Tocá las flechas del borde para correr filas y columnas hasta que todas las piezas queden unidas en una sola red, sin vueltas cerradas. Lo conectado con el centro se ilumina y las líneas rojas no se pueden cruzar."],
      en: ["Netslide", "Net, sliding whole rows."],
      modes: [[0, "Hacia ahí", "Push"], [2, "Al revés", "Pull"]],
    },
    cube: {
      es: ["Cubo", "Hacelo rodar y juntá los azules.", "Tocá hacia dónde tiene que rodar el cubo. En cada giro, la cara de abajo y la casilla cambian de color entre sí. Juntá los seis cuadrados azules en el cubo con la menor cantidad de movimientos."],
      en: ["Cube", "Roll it to pick up the blue squares."],
    },
    inertia: {
      es: ["Inercia", "No frena hasta chocar.", "Tocá hacia dónde tiene que ir la bola: sigue de largo hasta chocar con una pared o llegar a un círculo de freno. Juntá todas las gemas sin pisar las minas. Si explotás, deshacé la jugada y seguí."],
      en: ["Inertia", "It won't stop until it hits something."],
    },
    pegs: {
      es: ["Senku", "Saltá hasta que quede una sola.", "Arrastrá una ficha por encima de otra hasta un hueco libre, y la que saltaste sale del tablero. Terminá con una sola."],
      en: ["Pegs", "Jump until only one is left."],
    },
    flip: {
      es: ["Dar vuelta", "Iluminá todas las casillas.", "Al tocar una casilla se da vuelta junto con otras. El dibujo de cada una muestra cuáles. Dejalas todas iluminadas."],
      en: ["Flip", "Flip groups until all are lit."],
    },
    samegame: {
      es: ["Mismo color", "Vaciá el tablero por grupos.", "Tocá un grupo de dos o más del mismo color para elegirlo y otra vez para sacarlo. Los de arriba caen. Los grupos grandes dan muchos más puntos."],
      en: ["Same Game", "Clear the board group by group."],
    },
    signpost: {
      es: ["Flechas", "Seguí las flechas en orden.", "Uní todas las casillas en una sola fila, del primero al último número. Cada flecha apunta hacia la casilla que sigue, que puede estar a cualquier distancia. Arrastrá de una a la siguiente para unirlas."],
      en: ["Signpost", "Follow the arrows in order."],
      modes: [[0, "A la que sigue", "To the next"], [2, "A la de antes", "To the one before"]],
    },
    guess: {
      es: ["Código secreto", "Adiviná los colores ocultos.", "Arrastrá colores a la primera fila libre y tocá los círculos chicos para probar. Una marca negra es un color en su lugar y una blanca, un color correcto en otro lugar. Mantené apretado un color de la fila para repetirlo en la siguiente."],
      en: ["Guess", "Crack the hidden color code."],
      modes: [[0, "Mover", "Move"], [2, "Repetir", "Hold"]],
    },
  };

  var groups = [
    { es: "Para empezar", en: "Start here", ids: ["mines", "solo", "bridges", "net", "untangle", "flood"], first: true },
    { es: "Números y letras", en: "Numbers and letters", ids: ["keen", "towers", "unequal", "filling", "undead", "dominosa"] },
    { es: "Líneas y caminos", en: "Lines and paths", ids: ["loopy", "slant", "pearl", "rect", "palisade", "galaxies", "tracks", "signpost"] },
    { es: "Pintar y marcar", en: "Shade and mark", ids: ["mosaic", "pattern", "unruly", "range", "singles", "tents", "lightup", "magnets", "map", "blackbox", "guess"] },
    { es: "Mover y ordenar", en: "Move and sort", ids: ["fifteen", "sixteen", "twiddle", "netslide", "cube", "inertia", "pegs", "flip", "samegame"] },
  ];

  var ui = {
    es: {
      title: "Rompecabezas", lead: "Cuarenta para elegir, con tableros nuevos cada vez.", by: "De Simon Tatham, licencia MIT",
      resume: "Seguí donde quedaste", all: "Todos", rules: "Reglas", options: "Opciones", close: "Cerrar",
      newGame: "Nuevo", undo: "Deshacer", redo: "Rehacer", restart: "Empezar de nuevo", solve: "Ver la solución", prefs: "Preferencias",
      level: "Tamaño y dificultad", specific: "Abrir por código", random: "Abrir por semilla",
      erase: "Borrar", touch: "Cada toque", ghost: "Fantasma", vampire: "Vampiro", zombie: "Zombi",
      tap: "Un toque", hold: "Toque largo", click: "Clic", right: "Clic derecho", manual: "Manual completo (en inglés)", loading: "Preparando el tablero…",
      failed: "Este navegador no pudo abrir el rompecabezas. Probá con uno más nuevo.", ok: "Listo", cancel: "Cancelar", refused: "Ese valor no sirve para este rompecabezas.",
    },
    en: {
      title: "Puzzles", lead: "Forty to choose from, with a new board every time.", by: "By Simon Tatham, MIT license",
      resume: "Pick up where you left off", all: "All", rules: "Rules", options: "Options", close: "Close",
      newGame: "New", undo: "Undo", redo: "Redo", restart: "Start over", solve: "Show the solution", prefs: "Preferences",
      level: "Size and difficulty", specific: "Open by game ID", random: "Open by random seed",
      erase: "Erase", touch: "Each tap", ghost: "Ghost", vampire: "Vampire", zombie: "Zombie",
      tap: "Tap", hold: "Press and hold", click: "Click", right: "Right-click", manual: "Full manual", loading: "Setting up the board…",
      failed: "This browser couldn't open the puzzle. Try a newer one.", ok: "Done", cancel: "Cancel", refused: "",
    },
  };

  /* Lo que el juego escribe en inglés: tamaños, estado, opciones y avisos. Lo que no está acá queda como viene. */
  var phrases = [
    [/^COMPLETED?[!:]? ?/, "¡Resuelto! "], [/^CORRECT!$/, "¡Correcto!"], [/^DEAD! ?/, "¡Explotaste! "], [/^FAILED! ?/, "No alcanzó. "], [/^Cannot move! ?/, "No quedan jugadas. "],
    [/^Auto-solve(d|r used)\.? ?/, "Resuelto por el juego. "], [/^Auto solved/, "Resuelto por el juego"], [/Moves since auto-solve: /, "Jugadas desde la solución: "], [/\bMoves: /, "Jugadas: "],
    [/Active: /, "Conectadas: "], [/Marked: /, "Marcadas: "], [/Deaths: /, "Explosiones: "], [/Gems: /, "Gemas: "], [/Clues left: /, "Pistas que faltan: "], [/Score: /, "Puntos: "], [/Selected: /, "Elegidas: "],
    [/Balls marked: /, "Bolas marcadas: "], [/Click button to verify guesses\./, "Tocá el botón verde para comprobar."], [/ moves$/, " jugadas"], [/Region size: /, "Tamaño de cada zona: "],
    [/(\d+) wrong and (\d+) missed balls\./, "$1 mal puestas y $2 sin encontrar."], [/(\d+) too many balls marked\./, "Marcaste $1 de más."], [/ \((\d+) errors?\)/, " (errores: $1)"],
    [/ \(1 safe space remains\)/, " (queda 1 libre)"], [/ \((\d+) safe spaces remain\)/, " (quedan $1 libres)"],
    [/\bCustom\.\.\./, "A medida…"], [/^More\.\.\.$/, "Más…"], [/^More \(small\)$/, "Más (chicos)"], [/^More$/, "Más"],
    [/\bUnreasonable\b/, "Imposible"], [/\bUnreasonably hard\b/, "Imposible"], [/\bExtreme\b/, "Extremo"], [/\bAdvanced\b/, "Avanzado"], [/\bIntermediate\b/, "Intermedio"], [/\bBeginner\b/, "Principiante"], [/\bTrivial\b/, "Muy fácil"],
    [/\bBasic\b/, "Básico"], [/\bEasy\b/, "Fácil"], [/\bNormal\b/, "Normal"], [/\bMedium\b/, "Medio"], [/\bTricky\b/, "Con trampa"], [/\bHard\b/, "Difícil"], [/\bExpert\b/, "Experto"], [/\bRecursive\b/, "Imposible"], [/\bAmbiguous\b/, "Con dudas"], [/\bJigsaw\b/, "Irregular"], [/\bKiller\b/, "Con sumas"],
    [/\bmines\b/, "minas"], [/\bballs\b/, "bolas"], [/\bcolours\b/, "colores"], [/\bregions of size\b/, "zonas de"], [/\bregions\b/, "zonas"], [/\bpoints\b/, "puntos"], [/\brows only\b/, "solo filas"], [/\bOrder (\d)/, "Hasta el $1"], [/\bAdjacent\b/, "Consecutivos"], [/, multiplication only/, ", solo multiplicar"], [/, strip clues/, ", menos pistas"], [/, free ends/, ", puntas libres"], [/\bwrapping\b/, "sin bordes"], [/\bno barriers\b/, "sin barreras"], [/\borientable\b/, "con orientación"],
    [/\bTetrahedron\b/, "Tetraedro"], [/\bCube\b/, "Cubo"], [/\bOctahedron\b/, "Octaedro"], [/\bIcosahedron\b/, "Icosaedro"], [/\bCrosses\b/, "Cruces"], [/\bCross\b/, "Cruz"], [/\bOctagon\b/, "Octógono"], [/\bRandom\b/, "Al azar"], [/\bSquares\b/, "Cuadrados"], [/\bTriangular\b/, "Triángulos"], [/\bHoneycomb\b/, "Panal"],
    [/\beasy\b/, "fácil"], [/\bmedium\b/, "medio"], [/\btricky\b/, "con trampa"], [/\bhard\b/, "difícil"], [/^Unequal: /, "Signos: "], [/^Unequal$/, "Signos"], [/^Size: /, ""], [/^Standard$/, "Común"], [/^Super$/, "Súper"], [/, rotating (\dx\d) blocks/, ", grupos de $1"], [/\bKites\b/, "Cometas"], [/\bHats\b/, "Sombreros"], [/\bSpectres\b/, "Espectros"],
    [/^None$/, "Ninguna"], [/^(\d)-way diagonal mirror$/, "Espejo diagonal de $1"], [/^(\d)-way mirror$/, "Espejo de $1"], [/^(\d)-way rotation(al)?$/, "Giro de $1"],
    [/^"X" \(require every number in each main diagonal\)$/, "X: sin repetir en las dos diagonales"], [/^Irregular \(irregularly shaped sub-blocks\)$/, "Bloques irregulares"], [/^Con sumas \(digit sums\)$/, "Zonas con sumas"],
    [/^Width$/, "Ancho"], [/^Height$/, "Alto"], [/^Grid size$/, "Tamaño"], [/^Difficulty$/, "Dificultad"], [/^Grid type$/, "Tipo de grilla"], [/^Mines$/, "Minas"], [/^Ensure solubility$/, "Que siempre se pueda resolver"], [/^Ensure unique solution$/, "Una sola solución"], [/^Colours$/, "Colores"], [/^No\. of colours$/, "Cantidad de colores"], [/^No\. of balls$/, "Cantidad de bolas"], [/^Number of points$/, "Cantidad de puntos"], [/^Walls wrap around$/, "Sin bordes"], [/^Mode$/, "Modo"], [/^Symmetry$/, "Simetría"], [/^Extra moves permitted$/, "Jugadas de más"], [/^Allow duplicates$/, "Permitir repetidos"], [/^Allow blanks$/, "Permitir huecos"], [/^Multiplication only$/, "Solo multiplicar"], [/^Number of shuffling moves$/, "Cuánto se mezcla"], [/^Barrier probability$/, "Probabilidad de barreras"], [/^Columns of sub-blocks$/, "Columnas de bloques"], [/^Rows of sub-blocks$/, "Filas de bloques"], [/^Game ID$/, "Código"], [/^Game random seed$/, "Semilla"], [/^Keyboard shortcuts without Ctrl$/, "Atajos de teclado sin Ctrl"], [/^Keep mouse highlight after changing a pencil mark$/, "Seguir en la casilla después de anotar"],
    [/ configuration$/, ": a medida"], [/ preferences$/, ": preferencias"], [/ game selection$/, ": abrir por código"], [/ random selection$/, ": abrir por semilla"],
    [/^No game set up to solve$/, "Todavía no hay nada para resolver."], [/^Solution not known.*/, "No se conoce la solución de este tablero."], [/^Game has not been started yet$/, "Empezá a jugar primero."], [/^(Puzzle|Game) is already solved$/, "Ya está resuelto."], [/^This game does not support the Solve operation$/, "Este rompecabezas no muestra la solución."],
  ];

  function translate(text) {
    if (lang !== "es" || !text) return text;
    return phrases.reduce(function (out, pair) {
      return out.replace(pair[0], pair[1]);
    }, text);
  }

  return {
    lang: lang, list: list, groups: groups, ui: ui[lang], translate: translate,
    /* Dónde guarda cada rompecabezas su partida: { at, started, save }. */
    saveKey: function (id) { return "partida:" + id; },
    link: function (id) { return id + ".html?lang=" + lang; },
    name: function (id) { return list[id][lang][0]; },
    line: function (id) { return list[id][lang][1]; },
  };
})();
