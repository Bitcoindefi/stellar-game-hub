import type { Locale } from "@/lib/i18n/config";

/**
 * Para qué sirve cada recurso en un juego del hub, en una línea y en los dos
 * idiomas. Lo muestran la página de Recursos y el servidor MCP (src/lib/agents):
 * un agente elige por esta línea, así que dice cuándo conviene y qué cuidar.
 *
 * Un test (tests/gamedev-resources.test.ts) exige una entrada por recurso.
 */
export const RESOURCE_USES: Readonly<Record<string, Record<Locale, string>>> = {
  "opengame-gui": {
    es: "Pantallas de juego en sets completos: menú, HUD, pausa y resultados con un mismo estilo. Usalas como referencia de orden y tamaños, no como arte de tu juego.",
    en: "Game screens in complete sets: menu, HUD, pause and results in one style. Use them as reference for layout and sizes, not as your game's art.",
  },
  "opengame-characters": {
    es: "Personajes 3D en GLB con esqueleto y animaciones que se intercambian. Van adentro de tu juego, gratis; no se pueden volver a publicar los archivos sueltos ni en un repo público.",
    en: "3D characters as GLB with a skeleton and interchangeable animations. Free inside your game; the files themselves can't be shared again, not even in a public repo.",
  },
  polyfork: {
    es: "Modelos 3D low poly gratis en GLB, listos para Three.js: árboles, casas, vehículos y objetos. También se buscan desde la página Modelos 3D del hub.",
    en: "Free low poly 3D models as GLB, ready for Three.js: trees, houses, vehicles and props. You can also search them from the hub's 3D models page.",
  },
  tripo: {
    es: "Hace un modelo 3D a partir de una imagen y le pone esqueleto y texturas. Gasta créditos: buscá primero un modelo ya hecho.",
    en: "Turns an image into a 3D model and adds a skeleton and textures. It spends credits: look for a ready-made model first.",
  },
  elevenlabs: {
    es: "Efectos de sonido, música y voces a partir de una descripción. Gasta créditos: para sonidos simples alcanza con sfxr.",
    en: "Sound effects, music and voices from a description. It spends credits: for simple sounds, sfxr is enough.",
  },
  "game-icons": {
    es: "Más de 4.000 íconos vectoriales para el HUD y los botones. Son CC BY: nombrá al autor en los créditos del juego.",
    en: "More than 4,000 vector icons for the HUD and buttons. They are CC BY: name the author in your game's credits.",
  },
  lospec: {
    es: "Paletas de color para pixel art. Fijá una de 8 a 16 colores al empezar y usala en todo el juego.",
    en: "Color palettes for pixel art. Pick one with 8 to 16 colors at the start and use it across the whole game.",
  },
  "google-fonts": {
    es: "Tipografías de licencia abierta. Bajá el archivo y subilo con tu juego: adentro del hub no se cargan fuentes de otro sitio.",
    en: "Fonts with an open license. Download the file and ship it with your game: fonts from other sites don't load inside the hub.",
  },
  "game-ui-database": {
    es: "Capturas de interfaces de juegos publicados, por tipo de pantalla. Para ver cómo resolvieron otros un inventario o un HUD.",
    en: "Screenshots of interfaces from released games, by type of screen. To see how others solved an inventory or a HUD.",
  },
  "game-accessibility-guidelines": {
    es: "Accesibilidad punto por punto, en tres niveles. Cumplí por lo menos el básico: controles, contraste, texto legible y pausa.",
    en: "Accessibility point by point, in three levels. Meet at least the basic one: controls, contrast, readable text and pause.",
  },
  easings: {
    es: "Curvas de movimiento con su fórmula. Copiá una para cada salto, golpe o panel que aparece, en vez de mover todo a velocidad constante.",
    en: "Motion curves with their formulas. Copy one for each jump, hit or panel, instead of moving everything at constant speed.",
  },
  shadertoy: {
    es: "Miles de shaders con el código a la vista. Mirá la licencia de cada uno y medí cuánto pesa en un celular.",
    en: "Thousands of shaders with their code in view. Check each one's license and measure its cost on a phone.",
  },
  "book-of-shaders": {
    es: "Aprender shaders desde cero: formas, ruido y color. Para escribir los tuyos en vez de copiar.",
    en: "Learn shaders from zero: shapes, noise and color. To write your own instead of copying.",
  },
  tiled: {
    es: "Editor de mapas 2D por casillas. Exportá el mapa a JSON y dejalo en la carpeta del juego.",
    en: "2D tile map editor. Export the map to JSON and keep it in the game's folder.",
  },
  redblobgames: {
    es: "Guías interactivas de búsqueda de caminos, tableros hexagonales y mapas generados. La mejor explicación antes de programarlos.",
    en: "Interactive guides to pathfinding, hex grids and generated maps. The best explanation before you code them.",
  },
  sfxr: {
    es: "Efectos de sonido retro en un clic: salto, moneda, golpe. La forma más rápida de tener sonido propio.",
    en: "Retro sound effects in one click: jump, coin, hit. The fastest way to have your own sound.",
  },
  beepbox: {
    es: "Música chiptune en el navegador. Hacé un loop corto y exportalo liviano.",
    en: "Chiptune music in the browser. Make a short loop and export it small.",
  },
  freesound: {
    es: "Biblioteca enorme de sonidos. Cada archivo tiene su licencia: preferí CC0 y anotá el resto en los créditos.",
    en: "A huge library of sounds. Every file has its own license: prefer CC0 and list the rest in your credits.",
  },
  "game-developer": {
    es: "Balances de proyectos contados por quienes los hicieron. Leé uno del tamaño del tuyo antes de arrancar.",
    en: "Postmortems told by the people who made the games. Read one about your size before you start.",
  },
  "gdc-vault": {
    es: "Charlas gratis de la conferencia de desarrolladores de juegos: diseño, código y producción.",
    en: "Free talks from the Game Developers Conference: design, code and production.",
  },
  "game-programming-patterns": {
    es: "Libro gratis sobre cómo ordenar el código de un juego: ciclo principal, estados y objetos que se reusan.",
    en: "A free book on how to organize a game's code: main loop, states and reused objects.",
  },
  "itch-jams": {
    es: "Concursos cortos para hacer un juego con fecha de entrega. Sirven para terminar algo chico y completo.",
    en: "Short events to make a game with a deadline. Good for finishing something small and complete.",
  },
  steamdb: {
    es: "Jugadores y precios históricos en Steam. Para ver el tamaño de un género antes de invertir meses.",
    en: "Player counts and price history on Steam. To see how big a genre is before you invest months.",
  },
  gamalytic: {
    es: "Estimaciones de ventas en Steam. Tomalas como orden de magnitud.",
    en: "Sales estimates on Steam. Take them as an order of magnitude.",
  },
  "how-to-market-a-game": {
    es: "Qué funciona y qué no para dar a conocer un juego independiente.",
    en: "What works and what doesn't when you want people to find an indie game.",
  },
  "blender-mcp": {
    es: "Deja que un agente trabaje adentro de Blender: modelar, posar y sacar imágenes.",
    en: "Lets an agent work inside Blender: modeling, posing and rendering.",
  },
  pymeshlab: {
    es: "Limpia y une piezas sueltas de un modelo con Python, para que pese menos.",
    en: "Cleans and joins loose pieces of a model with Python, so it weighs less.",
  },
  meshlib: {
    es: "Repara modelos con agujeros o caras cruzadas antes de exportarlos.",
    en: "Repairs models with holes or crossed faces before you export them.",
  },
  unirig: {
    es: "Le pone esqueleto a un personaje de forma automática, para después animarlo.",
    en: "Adds a skeleton to a character automatically, so you can animate it.",
  },
  makehuman: {
    es: "Cuerpos humanos de base, ya proporcionados, para empezar un personaje.",
    en: "Base human bodies, already in proportion, to start a character from.",
  },
  "spring-bones": {
    es: "Rebote para capas, pelo y accesorios. Guardalo en la animación antes de exportar: la web no corre el complemento.",
    en: "Bounce for capes, hair and accessories. Bake it into the animation before exporting: the web doesn't run the add-on.",
  },
  ucupaint: {
    es: "Pintar texturas por capas adentro de Blender y juntarlas en una sola imagen chica.",
    en: "Paint textures in layers inside Blender and merge them into one small image.",
  },
  mantaflow: {
    es: "Humo y fuego simulados. En la web son muy pesados: pasalos a una tira de cuadros o un video.",
    en: "Simulated smoke and fire. Too heavy for the web: turn them into a strip of frames or a video.",
  },
  openvdb: {
    es: "El formato en que se guardan humo y fuego antes de convertirlos en imágenes.",
    en: "The format that stores smoke and fire before you turn them into images.",
  },
  geonodes: {
    es: "Geometría generada con Python en Blender: rayos, plantas, estructuras.",
    en: "Geometry generated with Python in Blender: lightning, plants, structures.",
  },
  cycles: {
    es: "Imágenes de alta calidad desde Blender para la portada y el tráiler. No corre en el navegador.",
    en: "High quality renders from Blender for the cover and the trailer. It doesn't run in the browser.",
  },
  ffmpeg: {
    es: "Arma el tráiler a partir de cuadros y achica audio y video.",
    en: "Builds the trailer from frames and shrinks audio and video.",
  },
  "gltf-blender-io": {
    es: "El último paso del 3D: exporta de Blender a GLB con esqueleto y animaciones.",
    en: "The last 3D step: exports from Blender to GLB with skeleton and animations.",
  },
  "procedural-animation-skill": {
    es: "Le enseña a un agente a animar personajes en Blender por código. Su licencia no es estándar: leela antes de usarla.",
    en: "Teaches an agent to animate characters in Blender with code. Its license isn't a standard one: read it before using it.",
  },
  gamerig: {
    es: "Esqueletos para juegos en Blender, sin huesos de más, listos para exportar.",
    en: "Game skeletons for Blender, without extra bones, ready to export.",
  },
  "expy-kit": {
    es: "Pasa animaciones de un esqueleto a otro en Blender. No encontramos su licencia en el repo: preguntale al autor antes de copiar su código.",
    en: "Moves animations from one skeleton to another in Blender. We found no license in its repo: ask the author before copying its code.",
  },
  pymeshfix: {
    es: "Cierra los agujeros de un modelo con una línea de Python.",
    en: "Closes the holes in a model with one line of Python.",
  },
  "camera-shakify": {
    es: "Movimiento de cámara en mano para el tráiler, dentro de Blender. Revisá su licencia: no es una estándar.",
    en: "Handheld camera motion for the trailer, inside Blender. Check its license: it isn't a standard one.",
  },
  "godot-mcp": {
    es: "Deja que tu agente maneje Godot: arma escenas, corre el juego, lee los errores y exporta. Corre en tu computadora; tené el proyecto en git.",
    en: "Lets your agent drive Godot: it builds scenes, runs the game, reads the errors and exports. It runs on your computer; keep the project in git.",
  },
  "simple-fps-weapon-system": {
    es: "Primera persona y cinco armas con recarga y retroceso, en GDScript. En la web los agujeros de bala no se ven, y algunos modelos piden crédito.",
    en: "First person and five weapons with reload and recoil, in GDScript. Bullet holes don't show on the web, and some models ask for credit.",
  },
  limboai: {
    es: "Enemigos con árboles de comportamiento en Godot, con editor visual. Para la web, bajá la versión GDExtension sin hilos y probá el export temprano.",
    en: "Enemies with behavior trees in Godot, with a visual editor. For the web, get the GDExtension version without threads and test the export early.",
  },
  sky3d: {
    es: "Cielo con día y noche para Godot. Bajá las nubes y los reflejos para el celular. La foto de la Vía Láctea pide crédito.",
    en: "A day and night sky for Godot. Lower the clouds and reflections for phones. Its Milky Way photo asks for credit.",
  },
  gut: {
    es: "Tests para Godot: tu agente comprueba solo que el daño y el puntaje dan lo que tienen que dar. Dejalos fuera del export.",
    en: "Tests for Godot: your agent can check by itself that damage and score come out right. Leave them out of the export.",
  },
  threejs: {
    es: "El motor 3D más usado en el navegador. Es la base de un juego que publicás como página: carga un GLB liviano y corre dentro del iframe. MIT.",
    en: "The most used 3D engine in the browser. The base for a game you publish as a page: it loads a light GLB and runs inside the iframe. MIT.",
  },
  babylonjs: {
    es: "Motor 3D completo, con física, materiales y editor. Más pesado que Three.js: elegilo si de verdad usás lo que trae. Apache 2.0.",
    en: "A full 3D engine, with physics, materials and an editor. Heavier than Three.js: pick it if you really use what it brings. Apache 2.0.",
  },
  playcanvas: {
    es: "Motor de juegos web, pensado para que carguen rápido en el celular. Bueno para 3D que tiene que arrancar livianito. MIT.",
    en: "A web game engine, built so games load fast on phones. Good for 3D that has to start light. MIT.",
  },
  littlejs: {
    es: "Motor 2D chico y rápido para pixel art y plataformas. Entra entero en el tope de Publicar sin pelearse con el peso. MIT.",
    en: "A tiny, fast 2D engine for pixel art and platformers. It fits whole under the Publish size cap without a weight fight. MIT.",
  },
  q1k3: {
    es: "El código de un FPS minúsculo, hecho para una jam de 13 KB. Léelo para ver cómo cabe un shooter entero en poquísimo. MIT.",
    en: "The source of a tiny FPS, built for a 13 KB jam. Read it to see how a whole shooter fits in almost nothing. MIT.",
  },
  postprocessing: {
    es: "Glow, profundidad de campo y color de cine sobre Three.js. Sumá un efecto por vez y medí el FPS en celular. Licencia zlib.",
    en: "Glow, depth of field and cinematic color on top of Three.js. Add one effect at a time and measure FPS on a phone. zlib license.",
  },
  lygia: {
    es: "Biblioteca enorme de shaders: agua, luz, ruido. OJO: su licencia Prosperity es NO comercial (prueba de 30 días). Para un juego pago, pedí permiso o buscá otra cosa.",
    en: "A huge shader library: water, light, noise. WARNING: its Prosperity license is noncommercial (30-day trial). For a paid game, get permission or use something else.",
  },
  "gamedevs-vfx": {
    es: "Explosiones, rayos y efectos mágicos ya hechos para la web. Probá el peso y la licencia de cada efecto antes de meterlo. MIT.",
    en: "Explosions, lightning and magic effects ready for the web. Test each effect's weight and license before you drop it in. MIT.",
  },
  "webgl-fluid": {
    es: "Simulación de fluido en tiempo real para estelas, humo y agua. Es cara en GPU: bajá la resolución para el celular. MIT.",
    en: "Real-time fluid simulation for trails, smoke and water. It's GPU-heavy: lower the resolution for phones. MIT.",
  },
  "wave-function-collapse": {
    es: "Genera mapas y niveles a partir de un ejemplo chico. El código es MIT, pero las imágenes de muestra no entran en la licencia: usá las tuyas.",
    en: "Generates maps and levels from a small example. The code is MIT, but the sample images aren't covered by the license: use your own.",
  },
  "ez-tree": {
    es: "Genera árboles y bosques en GLB para Three.js, con parámetros. Exportá y horneá: no generes miles de árboles en vivo. MIT.",
    en: "Generates trees and forests as GLB for Three.js, with parameters. Export and bake: don't generate thousands of trees live. MIT.",
  },
  "procedural-terrains": {
    es: "Montañas y terreno procedural en Three.js. Buen punto de partida para un mundo abierto chico; cuidá los polígonos en celular. MIT.",
    en: "Mountains and procedural terrain in Three.js. A good start for a small open world; watch the polygon count on phones. MIT.",
  },
  spark: {
    es: "Escenas reales con gaussian splatting en la web. Son archivos pesados: medí cuánto tardan en cargar antes de apostar por esto. MIT.",
    en: "Real scenes with gaussian splatting on the web. The files are heavy: measure load time before you bet on this. MIT.",
  },
  rapier: {
    es: "Física de verdad: colisiones, gravedad y cuerpos rígidos, en WebAssembly. Sumala cuando el control ya se siente bien. Apache 2.0.",
    en: "Real physics: collisions, gravity and rigid bodies, in WebAssembly. Add it once the controller already feels right. Apache 2.0.",
  },
  "camera-controls": {
    es: "Cámara que sigue al jugador con suavidad, para Three.js. Apuntala a un objetivo estable, no al cuerpo que rebota. MIT.",
    en: "A camera that follows the player smoothly, for Three.js. Aim it at a stable target, not the body that bobs. MIT.",
  },
  zzfx: {
    es: "Genera efectos de disparo, salto y explosión en una línea, sin archivos. Suena después del primer toque, como pide el navegador. MIT.",
    en: "Generates shot, jump and explosion sounds in one line, no files. It plays after the first tap, as the browser requires. MIT.",
  },
  animejs: {
    es: "Animación de menús, barras de vida y transiciones del HUD. Reusá las curvas de easing del hub y respetá prefers-reduced-motion. MIT.",
    en: "Animates menus, health bars and HUD transitions. Reuse the hub's easing curves and honor prefers-reduced-motion. MIT.",
  },
  nipplejs: {
    es: "Joystick virtual para jugar en el celular con el pulgar. Súmalo temprano: muchos juegos del hub se juegan en teléfono. MIT.",
    en: "A virtual joystick to play on phones with your thumb. Add it early: many hub games are played on a phone. MIT.",
  },
  trystero: {
    es: "Multijugador P2P sin servidor propio. Sólo si el juego vive en tu sitio: el sandbox del hub bloquea WebSockets, así que lo subido es de a uno. MIT.",
    en: "P2P multiplayer with no server of your own. Only if the game lives on your site: the hub sandbox blocks WebSockets, so uploads are single player. MIT.",
  },
  "vite-plugin-singlefile": {
    es: "Empaqueta todo el juego en un solo HTML. Encaja con el hub, que pide archivos propios y sin pedidos afuera. MIT.",
    en: "Bundles the whole game into a single HTML file. It fits the hub, which wants plain files and no outside requests. MIT.",
  },
};
