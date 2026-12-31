/**
 * Recursos de desarrollo de juegos, curados para quien hace juegos para el hub.
 *
 * Tres listas de recomendaciones públicas, cada una creditada a su autor:
 *   - 20 sitios gratis de @theozguratillay (arte, UI, audio, aprendizaje, mercado).
 *   - 13 repos open source de @0xKense1 para el pipeline 3D (Blender a glTF/Three.js).
 *   - 20 repos de @JamesDa55049936 para armar el juego web en sí: motores,
 *     calidad visual, mundos procedurales, controles y publicación.
 * Los que suma el hub (`source: "hub"`):
 *   - 5 repos para hacer un juego 3D o un FPS en Godot que después corra en la web.
 *     Los que se descartaron, y por qué, están en la guía.
 *   - 10 más: catálogos y herramientas que un agente puede usar por MCP, y repos
 *     para Blender.
 *
 * Es un módulo de datos tipado y neutro al idioma: nombres propios y URLs. Las
 * etiquetas de cada categoría y los textos de la página viven en los
 * diccionarios (`src/lib/i18n`), y para qué sirve cada recurso, en `uses.ts`. La
 * guía larga está en `docs/recursos-para-crear-juegos.md`.
 *
 * Es la misma lista que reparte el servidor MCP del hub (src/lib/agents).
 *
 * Un test (tests/gamedev-resources.test.ts) exige que cada entrada sea un link
 * https válido, sin ids ni URLs repetidas, con una categoría y una fuente
 * conocidas.
 */

/** Las recomendaciones públicas, cada una con su autor. */
export const RESOURCE_SOURCES = {
  theozguratillay: {
    handle: "@theozguratillay",
    url: "https://x.com/theozguratillay/status/2134227253055684950",
  },
  "0xKense1": {
    handle: "@0xKense1",
    url: "https://x.com/0xKense1/status/2134300535754805653",
  },
  JamesDa55049936: {
    handle: "@JamesDa55049936",
    url: "https://x.com/JamesDa55049936/status/2138417351460864376",
  },
} as const;

/** De qué lista sale un recurso. "hub": lo revisó el hub, sin un post que acreditar. */
export type ResourceSource = keyof typeof RESOURCE_SOURCES | "hub";

/** Las categorías, en el orden en que se muestran. */
export const RESOURCE_CATEGORIES = [
  "agent",
  "art",
  "ui",
  "feel",
  "tools",
  "audio",
  "learning",
  "market",
  "pipeline3d",
  "godot",
  "engine",
  "visual",
  "world",
  "controls",
  "ship",
] as const;

export type ResourceCategory = (typeof RESOURCE_CATEGORIES)[number];

/** Nota corta de licencia o tipo. El texto lo pone el diccionario, por idioma. */
export type ResourceBadge =
  | "open-source"
  | "cc-by"
  | "open-license"
  | "free-book"
  | "per-file-license"
  /** Gratis adentro de un juego; los archivos no se vuelven a publicar. */
  | "in-game-only"
  /** De uso libre, salvo revender los archivos. */
  | "free-use"
  /** Licencia no comercial: hay que pagar o pedir permiso para publicar o vender. */
  | "noncommercial"
  /** Pide una cuenta propia y gasta créditos. */
  | "paid-account"
  /** Sin una licencia estándar a la vista: hay que leerla o preguntar. */
  | "check-license";

export type GamedevResource = {
  /** Slug estable: key de React y de los tests. */
  id: string;
  /** Nombre propio del sitio o del repo. */
  name: string;
  /** URL exacta, verificada contra la fuente. */
  url: string;
  category: ResourceCategory;
  source: ResourceSource;
  /** Nota corta de licencia o tipo, cuando ayuda a dar crédito o a decidir. */
  badge?: ResourceBadge;
  /** Su servidor MCP, para conectarlo a un agente. */
  mcp?: string;
  /** La página con su licencia, si no está a la vista en `url`. */
  licenseUrl?: string;
};

/**
 * Los recursos. El orden dentro de cada categoría sigue el de su fuente.
 * No agregar nada sin su URL exacta: el test valida cada link.
 */
export const GAMEDEV_RESOURCES: readonly GamedevResource[] = [
  // --- Lo que un agente puede usar solo, por MCP ---
  { id: "opengame-gui", name: "OpenGame: Game UI Database", url: "https://opengame.io/gui", category: "agent", source: "hub", badge: "free-use", mcp: "https://gui.opengame.io/mcp", licenseUrl: "https://github.com/opengamehq/game-ui-database/blob/main/LICENSE.md" },
  { id: "opengame-characters", name: "OpenGame: Game Character Database", url: "https://opengame.io/gcd", category: "agent", source: "hub", badge: "in-game-only", mcp: "https://characters.opengame.io/mcp", licenseUrl: "https://github.com/opengamehq/game-character-database/blob/main/LICENSE.md" },
  { id: "polyfork", name: "Polyfork", url: "https://polyfork.dev", category: "agent", source: "hub", badge: "open-license", mcp: "https://polyfork.dev/mcp", licenseUrl: "https://polyfork.dev/licensing" },
  { id: "tripo", name: "Tripo", url: "https://www.tripo3d.ai", category: "agent", source: "hub", badge: "paid-account", mcp: "https://msapi.tripo3d.ai/mcp" },
  { id: "elevenlabs", name: "ElevenLabs", url: "https://elevenlabs.io/sound-effects", category: "agent", source: "hub", badge: "paid-account", mcp: "https://api.elevenlabs.io/v1/mcp" },

  // --- Arte, íconos y tipografías ---
  { id: "game-icons", name: "Game-icons.net", url: "https://game-icons.net", category: "art", source: "theozguratillay", badge: "cc-by" },
  { id: "lospec", name: "Lospec", url: "https://lospec.com", category: "art", source: "theozguratillay" },
  { id: "google-fonts", name: "Google Fonts", url: "https://fonts.google.com", category: "art", source: "theozguratillay", badge: "open-license" },

  // --- UI, HUD y accesibilidad ---
  { id: "game-ui-database", name: "Game UI Database", url: "https://gameuidatabase.com", category: "ui", source: "theozguratillay" },
  { id: "game-accessibility-guidelines", name: "Game Accessibility Guidelines", url: "https://gameaccessibilityguidelines.com", category: "ui", source: "theozguratillay" },

  // --- Game feel, animación y shaders ---
  { id: "easings", name: "Easings.net", url: "https://easings.net", category: "feel", source: "theozguratillay" },
  { id: "shadertoy", name: "Shadertoy", url: "https://shadertoy.com", category: "feel", source: "theozguratillay" },
  { id: "book-of-shaders", name: "The Book of Shaders", url: "https://thebookofshaders.com", category: "feel", source: "theozguratillay", badge: "free-book" },

  // --- Niveles, mundo y algoritmos ---
  { id: "tiled", name: "Tiled (mapeditor.org)", url: "https://mapeditor.org", category: "tools", source: "theozguratillay", badge: "open-source" },
  { id: "redblobgames", name: "Red Blob Games", url: "https://redblobgames.com", category: "tools", source: "theozguratillay" },

  // --- Audio y música ---
  { id: "sfxr", name: "sfxr (jsfxr)", url: "https://sfxr.me", category: "audio", source: "theozguratillay" },
  { id: "beepbox", name: "BeepBox", url: "https://beepbox.co", category: "audio", source: "theozguratillay" },
  { id: "freesound", name: "Freesound", url: "https://freesound.org", category: "audio", source: "theozguratillay", badge: "per-file-license" },

  // --- Aprender y arquitectura ---
  { id: "game-developer", name: "Game Developer", url: "https://gamedeveloper.com", category: "learning", source: "theozguratillay" },
  { id: "gdc-vault", name: "GDC Vault (gratis)", url: "https://gdcvault.com/free", category: "learning", source: "theozguratillay" },
  { id: "game-programming-patterns", name: "Game Programming Patterns", url: "https://gameprogrammingpatterns.com", category: "learning", source: "theozguratillay", badge: "free-book" },

  // --- Practicar, mercado y marketing ---
  { id: "itch-jams", name: "itch.io Game Jams", url: "https://itch.io/jams", category: "market", source: "theozguratillay" },
  { id: "steamdb", name: "SteamDB", url: "https://steamdb.info", category: "market", source: "theozguratillay" },
  { id: "gamalytic", name: "Gamalytic", url: "https://gamalytic.com", category: "market", source: "theozguratillay" },
  { id: "how-to-market-a-game", name: "How To Market A Game", url: "https://howtomarketagame.com", category: "market", source: "theozguratillay" },

  // --- Pipeline 3D: Blender a glTF/Three.js (repos open source) ---
  { id: "blender-mcp", name: "Blender MCP", url: "https://github.com/ahujasid/mcp-for-blender", category: "pipeline3d", source: "0xKense1", badge: "open-source" },
  { id: "pymeshlab", name: "PyMeshLab", url: "https://github.com/cnr-isti-vclab/PyMeshLab", category: "pipeline3d", source: "0xKense1", badge: "open-source" },
  { id: "meshlib", name: "MeshLib", url: "https://github.com/MeshInspector/MeshLib", category: "pipeline3d", source: "0xKense1", badge: "open-source" },
  { id: "unirig", name: "UniRig", url: "https://github.com/VAST-AI-Research/UniRig", category: "pipeline3d", source: "0xKense1", badge: "open-source" },
  { id: "makehuman", name: "MakeHuman", url: "https://github.com/makehumancommunity/makehuman", category: "pipeline3d", source: "0xKense1", badge: "open-source" },
  { id: "spring-bones", name: "Spring Bones", url: "https://github.com/artellblender/springbones", category: "pipeline3d", source: "0xKense1", badge: "open-source" },
  { id: "ucupaint", name: "Ucupaint", url: "https://github.com/ucupumar/ucupaint", category: "pipeline3d", source: "0xKense1", badge: "open-source" },
  { id: "mantaflow", name: "Mantaflow", url: "https://github.com/tum-pbs/mantaflow", category: "pipeline3d", source: "0xKense1", badge: "open-source" },
  { id: "openvdb", name: "OpenVDB", url: "https://github.com/AcademySoftwareFoundation/openvdb", category: "pipeline3d", source: "0xKense1", badge: "open-source" },
  { id: "geonodes", name: "geonodes", url: "https://github.com/al1brn/geonodes", category: "pipeline3d", source: "0xKense1", badge: "open-source" },
  { id: "cycles", name: "Cycles", url: "https://github.com/blender/cycles", category: "pipeline3d", source: "0xKense1", badge: "open-source" },
  { id: "ffmpeg", name: "FFmpeg", url: "https://github.com/FFmpeg/FFmpeg", category: "pipeline3d", source: "0xKense1", badge: "open-source" },
  { id: "gltf-blender-io", name: "glTF Blender IO", url: "https://github.com/KhronosGroup/glTF-Blender-IO", category: "pipeline3d", source: "0xKense1", badge: "open-source" },
  // Los que suma el hub.
  { id: "procedural-animation-skill", name: "Procedural Animation Skill", url: "https://github.com/remi-kailli/blender-procedural-animation-skill", category: "pipeline3d", source: "hub", badge: "check-license" },
  { id: "gamerig", name: "GameRig", url: "https://github.com/Arminando/GameRig", category: "pipeline3d", source: "hub", badge: "open-source" },
  { id: "expy-kit", name: "Expy Kit", url: "https://github.com/pKrime/Expy-Kit", category: "pipeline3d", source: "hub", badge: "check-license" },
  { id: "pymeshfix", name: "PyMeshFix", url: "https://github.com/pyvista/pymeshfix", category: "pipeline3d", source: "hub", badge: "open-source" },
  { id: "camera-shakify", name: "Camera Shakify", url: "https://github.com/EatTheFuture/camera_shakify", category: "pipeline3d", source: "hub", badge: "check-license" },

  // --- Godot: 3D y FPS para la web (repos open source, revisados por el hub) ---
  { id: "godot-mcp", name: "Godot MCP", url: "https://github.com/tugcantopaloglu/godot-mcp", category: "godot", source: "hub", badge: "open-source" },
  { id: "simple-fps-weapon-system", name: "Simple FPS Weapon System", url: "https://github.com/Jeh3no/Godot-Simple-FPS-Weapon-System", category: "godot", source: "hub", badge: "open-source" },
  { id: "limboai", name: "LimboAI", url: "https://github.com/limbonaut/limboai", category: "godot", source: "hub", badge: "open-source" },
  { id: "sky3d", name: "Sky3D", url: "https://github.com/TokisanGames/Sky3D", category: "godot", source: "hub", badge: "open-source" },
  { id: "gut", name: "GUT (Godot Unit Test)", url: "https://github.com/bitwes/Gut", category: "godot", source: "hub", badge: "open-source" },

  // --- Armar el juego web: 20 repos de @JamesDa55049936 ---
  // Motores y frameworks web.
  { id: "threejs", name: "Three.js", url: "https://github.com/mrdoob/three.js", category: "engine", source: "JamesDa55049936", badge: "open-source" },
  { id: "babylonjs", name: "Babylon.js", url: "https://github.com/BabylonJS/Babylon.js", category: "engine", source: "JamesDa55049936", badge: "open-source" },
  { id: "playcanvas", name: "PlayCanvas", url: "https://github.com/playcanvas/engine", category: "engine", source: "JamesDa55049936", badge: "open-source" },
  { id: "littlejs", name: "LittleJS", url: "https://github.com/KilledByAPixel/LittleJS", category: "engine", source: "JamesDa55049936", badge: "open-source" },
  { id: "q1k3", name: "Q1K3", url: "https://github.com/phoboslab/q1k3", category: "engine", source: "JamesDa55049936", badge: "open-source" },
  // Calidad visual: posproceso, shaders y VFX.
  { id: "postprocessing", name: "Postprocessing", url: "https://github.com/pmndrs/postprocessing", category: "visual", source: "JamesDa55049936", badge: "open-source" },
  { id: "lygia", name: "LYGIA", url: "https://github.com/patriciogonzalezvivo/lygia", category: "visual", source: "JamesDa55049936", badge: "noncommercial", licenseUrl: "https://github.com/patriciogonzalezvivo/lygia/blob/main/LICENSE.md" },
  { id: "gamedevs-vfx", name: "00GameDevs VFX", url: "https://github.com/00vchannel/00GameDevs-VFX-Library", category: "visual", source: "JamesDa55049936", badge: "open-source" },
  { id: "webgl-fluid", name: "WebGL Fluid Simulation", url: "https://github.com/PavelDoGreat/WebGL-Fluid-Simulation", category: "visual", source: "JamesDa55049936", badge: "open-source" },
  // Mundos y terreno procedural.
  { id: "wave-function-collapse", name: "WaveFunctionCollapse", url: "https://github.com/mxgmn/WaveFunctionCollapse", category: "world", source: "JamesDa55049936", badge: "open-source" },
  { id: "ez-tree", name: "EZ-Tree", url: "https://github.com/dgreenheck/ez-tree", category: "world", source: "JamesDa55049936", badge: "open-source" },
  { id: "procedural-terrains", name: "Procedural Terrains", url: "https://github.com/ZyFou/ProceduralTerrains", category: "world", source: "JamesDa55049936", badge: "open-source" },
  { id: "spark", name: "Spark", url: "https://github.com/sparkjsdev/spark", category: "world", source: "JamesDa55049936", badge: "open-source" },
  // Controles, física y feel.
  { id: "rapier", name: "Rapier", url: "https://github.com/dimforge/rapier", category: "controls", source: "JamesDa55049936", badge: "open-source" },
  { id: "camera-controls", name: "Camera Controls", url: "https://github.com/yomotsu/camera-controls", category: "controls", source: "JamesDa55049936", badge: "open-source" },
  { id: "zzfx", name: "ZzFX", url: "https://github.com/KilledByAPixel/ZzFX", category: "controls", source: "JamesDa55049936", badge: "open-source" },
  { id: "animejs", name: "Anime.js", url: "https://github.com/juliangarnier/anime", category: "controls", source: "JamesDa55049936", badge: "open-source" },
  { id: "nipplejs", name: "nipplejs", url: "https://github.com/yoannmoinet/nipplejs", category: "controls", source: "JamesDa55049936", badge: "open-source" },
  // Multijugador y publicación.
  { id: "trystero", name: "Trystero", url: "https://github.com/dmotz/trystero", category: "ship", source: "JamesDa55049936", badge: "open-source" },
  { id: "vite-plugin-singlefile", name: "vite-plugin-singlefile", url: "https://github.com/richardtallent/vite-plugin-singlefile", category: "ship", source: "JamesDa55049936", badge: "open-source" },
];

/** Cantidad total de recursos. Útil para el intro de la página y los tests. */
export const RESOURCE_COUNT = GAMEDEV_RESOURCES.length;

/** Los recursos de una categoría, en su orden original. */
export function resourcesByCategory(category: ResourceCategory): GamedevResource[] {
  return GAMEDEV_RESOURCES.filter((r) => r.category === category);
}

/**
 * Los recursos agrupados por categoría, en el orden de `RESOURCE_CATEGORIES`.
 * Deja afuera las categorías sin recursos.
 */
export function groupedResources(): { category: ResourceCategory; items: GamedevResource[] }[] {
  return RESOURCE_CATEGORIES.map((category) => ({ category, items: resourcesByCategory(category) })).filter(
    (group) => group.items.length > 0,
  );
}

/** El host de una URL, para mostrar debajo del nombre (ej. "github.com"). */
export function resourceHost(url: string): string {
  return new URL(url).host.replace(/^www\./, "");
}
