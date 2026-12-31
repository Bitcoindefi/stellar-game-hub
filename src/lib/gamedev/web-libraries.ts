import type { Locale } from "@/lib/i18n/config";
import type { GamedevResource, ResourceBadge, ResourceCategory } from "./resources";

/**
 * Los 20 repos de @JamesDa55049936 para armar el juego web en sí (motores,
 * calidad visual, mundos procedurales, controles y publicación).
 *
 * Van en una tabla compacta, una fila por repo, con todo lo suyo junto: metadata
 * y el "para qué sirve" en los dos idiomas. De acá salen las entradas de
 * `GAMEDEV_RESOURCES` (resources.ts) y de `RESOURCE_USES` (uses.ts), sin repetir
 * los datos en dos lugares. Es la misma fuente única que el resto de la guía
 * nombra como "Fuente 4".
 *
 * Columnas, separadas por `|`: id, nombre, url, categoría, etiqueta de licencia,
 * texto de la licencia (vacío salvo LYGIA), para qué sirve en español, y en
 * inglés. El texto no lleva `|`.
 */
const SOURCE = "JamesDa55049936";

const TABLE = `
threejs|Three.js|https://github.com/mrdoob/three.js|engine|open-source||El motor 3D más usado en el navegador. Es la base de un juego que publicás como página: carga un GLB liviano y corre dentro del iframe. MIT.|The most used 3D engine in the browser. The base for a game you publish as a page: it loads a light GLB and runs inside the iframe. MIT.
babylonjs|Babylon.js|https://github.com/BabylonJS/Babylon.js|engine|open-source||Motor 3D completo, con física, materiales y editor. Más pesado que Three.js: elegilo si de verdad usás lo que trae. Apache 2.0.|A full 3D engine, with physics, materials and an editor. Heavier than Three.js: pick it if you really use what it brings. Apache 2.0.
playcanvas|PlayCanvas|https://github.com/playcanvas/engine|engine|open-source||Motor de juegos web, pensado para que carguen rápido en el celular. Bueno para 3D que tiene que arrancar livianito. MIT.|A web game engine, built so games load fast on phones. Good for 3D that has to start light. MIT.
littlejs|LittleJS|https://github.com/KilledByAPixel/LittleJS|engine|open-source||Motor 2D chico y rápido para pixel art y plataformas. Entra entero en el tope de Publicar sin pelearse con el peso. MIT.|A tiny, fast 2D engine for pixel art and platformers. It fits whole under the Publish size cap without a weight fight. MIT.
q1k3|Q1K3|https://github.com/phoboslab/q1k3|engine|open-source||El código de un FPS minúsculo, hecho para una jam de 13 KB. Léelo para ver cómo cabe un shooter entero en poquísimo. MIT.|The source of a tiny FPS, built for a 13 KB jam. Read it to see how a whole shooter fits in almost nothing. MIT.
postprocessing|Postprocessing|https://github.com/pmndrs/postprocessing|visual|open-source||Glow, profundidad de campo y color de cine sobre Three.js. Sumá un efecto por vez y medí el FPS en celular. Licencia zlib.|Glow, depth of field and cinematic color on top of Three.js. Add one effect at a time and measure FPS on a phone. zlib license.
lygia|LYGIA|https://github.com/patriciogonzalezvivo/lygia|visual|noncommercial|https://github.com/patriciogonzalezvivo/lygia/blob/main/LICENSE.md|Biblioteca enorme de shaders: agua, luz, ruido. OJO: su licencia Prosperity es NO comercial (prueba de 30 días). Para un juego pago, pedí permiso o buscá otra cosa.|A huge shader library: water, light, noise. WARNING: its Prosperity license is noncommercial (30-day trial). For a paid game, get permission or use something else.
gamedevs-vfx|00GameDevs VFX|https://github.com/00vchannel/00GameDevs-VFX-Library|visual|open-source||Explosiones, rayos y efectos mágicos ya hechos para la web. Probá el peso y la licencia de cada efecto antes de meterlo. MIT.|Explosions, lightning and magic effects ready for the web. Test each effect's weight and license before you drop it in. MIT.
webgl-fluid|WebGL Fluid Simulation|https://github.com/PavelDoGreat/WebGL-Fluid-Simulation|visual|open-source||Simulación de fluido en tiempo real para estelas, humo y agua. Es cara en GPU: bajá la resolución para el celular. MIT.|Real-time fluid simulation for trails, smoke and water. It's GPU-heavy: lower the resolution for phones. MIT.
wave-function-collapse|WaveFunctionCollapse|https://github.com/mxgmn/WaveFunctionCollapse|world|open-source||Genera mapas y niveles a partir de un ejemplo chico. El código es MIT, pero las imágenes de muestra no entran en la licencia: usá las tuyas.|Generates maps and levels from a small example. The code is MIT, but the sample images aren't covered by the license: use your own.
ez-tree|EZ-Tree|https://github.com/dgreenheck/ez-tree|world|open-source||Genera árboles y bosques en GLB para Three.js, con parámetros. Exportá y horneá: no generes miles de árboles en vivo. MIT.|Generates trees and forests as GLB for Three.js, with parameters. Export and bake: don't generate thousands of trees live. MIT.
procedural-terrains|Procedural Terrains|https://github.com/ZyFou/ProceduralTerrains|world|open-source||Montañas y terreno procedural en Three.js. Buen punto de partida para un mundo abierto chico; cuidá los polígonos en celular. MIT.|Mountains and procedural terrain in Three.js. A good start for a small open world; watch the polygon count on phones. MIT.
spark|Spark|https://github.com/sparkjsdev/spark|world|open-source||Escenas reales con gaussian splatting en la web. Son archivos pesados: medí cuánto tardan en cargar antes de apostar por esto. MIT.|Real scenes with gaussian splatting on the web. The files are heavy: measure load time before you bet on this. MIT.
rapier|Rapier|https://github.com/dimforge/rapier|controls|open-source||Física de verdad: colisiones, gravedad y cuerpos rígidos, en WebAssembly. Sumala cuando el control ya se siente bien. Apache 2.0.|Real physics: collisions, gravity and rigid bodies, in WebAssembly. Add it once the controller already feels right. Apache 2.0.
camera-controls|Camera Controls|https://github.com/yomotsu/camera-controls|controls|open-source||Cámara que sigue al jugador con suavidad, para Three.js. Apuntala a un objetivo estable, no al cuerpo que rebota. MIT.|A camera that follows the player smoothly, for Three.js. Aim it at a stable target, not the body that bobs. MIT.
zzfx|ZzFX|https://github.com/KilledByAPixel/ZzFX|controls|open-source||Genera efectos de disparo, salto y explosión en una línea, sin archivos. Suena después del primer toque, como pide el navegador. MIT.|Generates shot, jump and explosion sounds in one line, no files. It plays after the first tap, as the browser requires. MIT.
animejs|Anime.js|https://github.com/juliangarnier/anime|controls|open-source||Animación de menús, barras de vida y transiciones del HUD. Reusá las curvas de easing del hub y respetá prefers-reduced-motion. MIT.|Animates menus, health bars and HUD transitions. Reuse the hub's easing curves and honor prefers-reduced-motion. MIT.
nipplejs|nipplejs|https://github.com/yoannmoinet/nipplejs|controls|open-source||Joystick virtual para jugar en el celular con el pulgar. Súmalo temprano: muchos juegos del hub se juegan en teléfono. MIT.|A virtual joystick to play on phones with your thumb. Add it early: many hub games are played on a phone. MIT.
trystero|Trystero|https://github.com/dmotz/trystero|ship|open-source||Multijugador P2P sin servidor propio. Sólo si el juego vive en tu sitio: el sandbox del hub bloquea WebSockets, así que lo subido es de a uno. MIT.|P2P multiplayer with no server of your own. Only if the game lives on your site: the hub sandbox blocks WebSockets, so uploads are single player. MIT.
vite-plugin-singlefile|vite-plugin-singlefile|https://github.com/richardtallent/vite-plugin-singlefile|ship|open-source||Empaqueta todo el juego en un solo HTML. Encaja con el hub, que pide archivos propios y sin pedidos afuera. MIT.|Bundles the whole game into a single HTML file. It fits the hub, which wants plain files and no outside requests. MIT.
`;

type WebLibrary = { resource: GamedevResource; uses: Record<Locale, string> };

const rows: WebLibrary[] = TABLE.trim()
  .split("\n")
  .map((line) => {
    const [id, name, url, category, badge, licenseUrl, es, en] = line.split("|");
    const resource: GamedevResource = {
      id,
      name,
      url,
      category: category as ResourceCategory,
      source: SOURCE,
      badge: badge as ResourceBadge,
      ...(licenseUrl ? { licenseUrl } : {}),
    };
    return { resource, uses: { es, en } };
  });

/** Las 20 entradas tipadas para `GAMEDEV_RESOURCES`. */
export const WEB_GAME_LIBRARIES: readonly GamedevResource[] = rows.map((r) => r.resource);

/** El "para qué sirve" de cada repo, por id, para `RESOURCE_USES`. */
export const WEB_GAME_LIBRARY_USES: Readonly<Record<string, Record<Locale, string>>> = Object.fromEntries(
  rows.map((r) => [r.resource.id, r.uses]),
);

/**
 * Las etiquetas de las cinco categorías nuevas (título y texto), en los dos
 * idiomas, en la misma tabla compacta. Los diccionarios (es.ts, en.ts) las
 * meten con un spread en `resources.categories`, así el texto no se repite con
 * la misma estructura en los dos archivos.
 *
 * Columnas, separadas por `|`: categoría, título y texto en español, y título y
 * texto en inglés.
 */
const CATEGORY_TABLE = `
engine|Motores y frameworks web|La base del juego en sí: motores 3D y 2D que corren en el navegador, más un FPS minúsculo para leer. Reusá un motor maduro antes de escribir el tuyo.|Web engines and frameworks|The base of the game itself: 3D and 2D engines that run in the browser, plus a tiny FPS to read. Reuse a mature engine before writing your own.
visual|Calidad visual: posproceso, shaders y VFX|Glow, profundidad de campo, shaders y efectos ya hechos para que el juego no se vea barato. Sumá uno por vez y medí el FPS en celular.|Visual quality: postprocessing, shaders and VFX|Glow, depth of field, shaders and ready-made effects so the game doesn't look cheap. Add one at a time and measure the FPS on a phone.
world|Mundos y terreno procedural|Generá mapas, árboles, montañas y escenas reales en vez de modelar todo a mano. Horneá el resultado y mandalo liviano a la web.|Procedural worlds and terrain|Generate maps, trees, mountains and real scenes instead of modeling everything by hand. Bake the result and ship it light.
controls|Controles, física y feel|Física de verdad, cámara suave, sonido procedural, animación del HUD y joystick para celular: el jugo que hace que un juego se sienta bien.|Controls, physics and feel|Real physics, a smooth camera, procedural sound, HUD animation and a mobile joystick: the juice that makes a game feel good.
ship|Multijugador y publicación|Multijugador P2P (sólo en tu propio sitio) y empaquetar todo el juego en un solo HTML. El sandbox del hub bloquea los pedidos afuera.|Multiplayer and shipping|P2P multiplayer (only on your own site) and packing the whole game into a single HTML file. The hub sandbox blocks outside requests.
`;

type CategoryLabel = { title: string; body: string };
/** Las cinco categorías que aportan estos repos. Son un subconjunto de ResourceCategory. */
type WebCategory = "engine" | "visual" | "world" | "controls" | "ship";

const categoryRows = CATEGORY_TABLE.trim()
  .split("\n")
  .map((line) => {
    const [category, esTitle, esBody, enTitle, enBody] = line.split("|");
    return { category: category as WebCategory, es: { title: esTitle, body: esBody }, en: { title: enTitle, body: enBody } };
  });

/**
 * Las etiquetas por idioma, con las cinco claves exactas, para meter con spread
 * en `resources.categories` de cada diccionario sin repetir su estructura en los
 * dos archivos. Las claves literales se preservan en el tipo del diccionario.
 */
export const WEB_CATEGORY_LABELS: Record<Locale, Record<WebCategory, CategoryLabel>> = {
  es: Object.fromEntries(categoryRows.map((r) => [r.category, r.es])) as Record<WebCategory, CategoryLabel>,
  en: Object.fromEntries(categoryRows.map((r) => [r.category, r.en])) as Record<WebCategory, CategoryLabel>,
};
