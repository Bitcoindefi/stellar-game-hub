import type { Locale } from "@/lib/i18n/config";
import { WEB_GAME_LIBRARY_USES } from "./web-libraries";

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
  bob: {
    es: "Modelador 3D por código: tu agente escribe un script corto y Bob modela, ilumina, renderiza y exporta GLB con clips de animación, física (caídas, bisagras, soga, tela, soft body), pelaje, clima y esqueletos con ciclos de caminata, listo para Three.js. Para props, objetos, escenas y assets procedurales de un juego 3D, no para personajes orgánicos (ahí suele ganar Tripo) ni para 2D.",
    en: "Code-driven 3D modeler: your agent writes a short script and Bob models, lights, renders and exports GLB with animation clips, physics (drop, hinge, rope, cloth, soft body), fur, weather and skeletons with walk cycles, ready for Three.js. For props, objects, scenes and procedural assets in a 3D game, not for organic characters (Tripo tends to win there) or for 2D.",
  },
  "mengto-skills": {
    es: "Biblioteca MIT de skills de agente (Codex, Claude, Cursor) para armar juegos, personajes 3D, animación e interacción. La recomendación principal del hub para un agente que construye un juego: el agente lee la skill que necesita y sigue sus pasos.",
    en: "MIT library of agent skills (Codex, Claude, Cursor) for building games, 3D characters, animation and interaction. The hub's main pick for an agent that builds a game: the agent reads the skill it needs and follows its steps.",
  },
  "blender-skills": {
    es: "Skills MIT de Blender (5.2 LTS y 5.3) para un agente: modelado, materiales, rigging, física, cámara y QA automático. Necesita Blender instalado y es pipeline de assets offline, no runtime web: generá el GLB acá y cargalo en Three.js. Para un asset rápido, Bob (https://github.com/Bndrwe/bob) es más liviano; dejá estas skills para el trabajo fino.",
    en: "MIT Blender skills (5.2 LTS and 5.3) for an agent: modeling, materials, rigging, physics, camera and automated QA. Needs Blender installed and is an offline asset pipeline, not a web runtime: build the GLB here and load it in Three.js. For a quick asset, Bob (https://github.com/Bndrwe/bob) is lighter; keep these skills for the fine work.",
  },
  nanolize: {
    es: "Opcional, para los trailers: code2video con licencia Apache 2.0 que coordina agentes para armar la escena en Blender y exportar un video. Su harness multiagente corre en un cluster Linux con Slurm, no es local simple; la skill suelta de Nano Code2Video sí le sirve a un solo agente. Úsalo solo para el tráiler, no para los assets que cargás en la web.",
    en: "Optional, for the trailers: Apache 2.0 code2video that coordinates agents to build the scene in Blender and export a video. Its multi-agent harness runs on a Linux Slurm cluster, not a simple local tool; the standalone Nano Code2Video skill does help a single agent. Use it only for the trailer, not for the assets you load on the web.",
  },
  "ajian-motion": {
    es: "Motor open source (MIT) de animación humana procedural: genera caminatas, giros, saltos, parkour y gestos con tiempos, y los exporta a BVH o JSON para pasarlos a un esqueleto humanoide, como los de OpenGame. El personaje Ajian que trae es aparte y no comercial: dejalo fuera del juego y del repo. Úsalo cuando la animación que necesitás no está en un set ya hecho; la guía get_character_motion explica cómo.",
    en: "Open-source (MIT) engine for procedural human animation: generates walks, turns, vaults, parkour and timed gestures, and exports them to BVH or JSON to retarget onto a humanoid rig, such as OpenGame's. Its bundled Ajian character is separate and noncommercial: keep it out of the game and the repo. Reach for it when the motion you need is not in a ready set; the get_character_motion guide explains how.",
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
  // Los 20 repos de @JamesDa55049936 traen su "para qué sirve" bilingüe en la
  // misma tabla de web-libraries.ts donde se definen.
  ...WEB_GAME_LIBRARY_USES,
};
