import type { Locale } from "@/lib/i18n/config";
import { SITE_URL } from "@/lib/site";

/** La dirección del servidor MCP del hub. */
export const MCP_URL = `${SITE_URL}/mcp`;
/** El índice para agentes que no se conectan por MCP. */
export const LLMS_URL = `${SITE_URL}/llms.txt`;
export const MCP_NAME = "stellar-game-hub";
export const MAX_IDEA = 600;
/** El juego de ejemplo, adentro de public/. */
export const STARTER_DIR = "games/apagon";

/**
 * El post de @Linwzot con las 20 librerías y el prompt del juego de carreras. Las
 * librerías ya estaban en el hub (las trajo @JamesDa55049936, ver web-libraries.ts);
 * lo que suma es la forma de combinarlas y el ejemplo, que acredita este prompt.
 */
export const LINWZOT_POST = "https://x.com/Linwzot/status/2139100600415740043";

/**
 * El pedido para crear un juego. Lo arma la página /crear, para copiar y pegar,
 * y es también el prompt `create_game` del servidor MCP. Sirve en un agente
 * conectado al hub y en uno que sólo puede leer páginas.
 */
export function buildPrompt({ idea, lang }: { idea: string; lang: Locale }): string {
  const mine = idea.replace(/\s+/g, " ").trim().slice(0, MAX_IDEA);
  return lang === "es"
    ? `Hagamos un videojuego web para Stellar Game Hub.

Mi idea: ${mine || "todavía no tengo una. Proponeme tres, distintas entre sí y chicas, y esperá a que elija."}

Cómo trabajar:
1. Usá el servidor MCP "${MCP_NAME}" (${MCP_URL}). Si no lo tenés conectado, leé ${LLMS_URL} y seguí sus links.
2. Empezá por la guía (get_game_guide): dice qué puede hacer un juego adentro del hub. Después leé la guía de oficio (get_craft_guide): cómo dirigir al modelo, los playtests y qué herramienta usar según el tipo de juego.
3. Buscá arte, sonido y modelos en el directorio (search_resources, search_3d_models). Si lleva personajes 3D, seguí get_3d_characters. Si hace falta un motor, física o un joystick, get_web_libraries dice qué archivos copiar. Respetá la licencia de cada uno.
4. Mirá el juego de ejemplo (get_starter_game) para la estructura, pero que el mío tenga reglas, arte y nombre propios.
5. Hacé primero una versión chica que se pueda jugar de punta a punta. Después mejorala.
6. Revisá los archivos con check_game hasta que no queden errores, y jugalo en un navegador, en tamaño de computadora y de celular.
7. Al final mostrame cómo abrirlo, qué recursos usaste con su licencia y qué falta.

No gastes plata, no crees cuentas y no publiques nada sin preguntarme.`
    : `Let's make a web game for Stellar Game Hub.

My idea: ${mine || "I don't have one yet. Suggest three small ones, different from each other, and wait for me to choose."}

How to work:
1. Use the MCP server "${MCP_NAME}" (${MCP_URL}). If it isn't connected, read ${LLMS_URL} and follow its links.
2. Start with the guide (get_game_guide): it says what a game can do inside the hub. Then read the craft guide (get_craft_guide): how to direct the model, playtesting, and which tool fits each kind of game.
3. Look for art, sound and models in the directory (search_resources, search_3d_models). If it has 3D characters, follow get_3d_characters. If it needs an engine, physics or a joystick, get_web_libraries says which files to copy. Respect the license of each one.
4. Look at the example game (get_starter_game) for the structure, but give mine its own rules, art and name.
5. Make a small version first that can be played from start to end. Then improve it.
6. Check the files with check_game until there are no errors left, and play it in a browser, at computer and phone size.
7. At the end, show me how to open it, which resources you used with their licenses, and what is missing.

Don't spend money, create accounts or publish anything without asking me.`;
}

/** El prompt `add_verified_scores`: sumarle a un juego puntajes que comprueba un contrato. */
export function verifiedPrompt({ rules, lang }: { rules: string; lang: Locale }): string {
  const mine = rules.replace(/\s+/g, " ").trim().slice(0, MAX_IDEA);
  return lang === "es"
    ? `Quiero que los puntajes de mi juego los compruebe un contrato de Stellar, sin que haya que confiar en nadie.

Las reglas de mi juego: ${mine || "leelas del código que tenés a mano."}

1. Leé get_stellar_guide del servidor MCP "${MCP_NAME}" (${MCP_URL}).
2. Decime primero si mi juego sirve para esto: tiene que poder repetirse igual a partir de una semilla y una lista de jugadas. Si no sirve, proponé el cambio más chico.
3. Separá las reglas en un módulo puro de JavaScript y escribilas también en Rust, como contrato de reglas.
4. Generá partidas con el módulo de JavaScript y comprobá que el contrato dé el mismo puntaje en todas, también que rechace las ilegales.
5. Trabajá sólo en testnet. No despliegues nada ni uses ninguna clave sin preguntarme.`
    : `I want a Stellar contract to check the scores of my game, so nobody has to be trusted.

The rules of my game: ${mine || "read them from the code you have at hand."}

1. Read get_stellar_guide from the MCP server "${MCP_NAME}" (${MCP_URL}).
2. Tell me first if my game fits: it must play out the same way from a seed and a list of moves. If it doesn't, suggest the smallest change.
3. Move the rules to a pure JavaScript module and write them in Rust too, as a rules contract.
4. Generate runs with the JavaScript module and check that the contract gives the same score for all of them, and that it rejects the illegal ones.
5. Work on testnet only. Don't deploy anything or use any key without asking me.`;
}

/**
 * El prompt `build_from_libraries`: armar un juego reusando componentes open source
 * maduros en vez de reescribirlos, con el juego de carreras 3D del post como ejemplo.
 * No repite la lista de 20 librerías (sale de get_web_libraries y search_resources):
 * reparte cada tarea a una librería y manda a buscarla con las herramientas del hub.
 */
export function buildFromLibrariesPrompt({ idea, lang }: { idea: string; lang: Locale }): string {
  const mine = idea.replace(/\s+/g, " ").trim().slice(0, MAX_IDEA);
  return lang === "es"
    ? `Hagamos un videojuego web para Stellar Game Hub reusando componentes open source maduros en vez de reescribirlos.

Mi idea: ${mine || "un juego de carreras 3D de mundo abierto que se juegue en el navegador"}.

La regla es no reescribir lo que ya existe: por cada tarea, traé una librería ya hecha en vez de programarla. Para un juego de carreras 3D de mundo abierto el reparto es:
- Escena y render 3D: Three.js.
- Física del auto y colisiones: Rapier.
- Pista de montaña y terreno: Procedural Terrains.
- Vegetación: EZ-Tree.
- Acabado visual (glow, profundidad de campo, color): Postprocessing.
- Sonido del motor, nitro y choques: ZzFX, o generate_sound para archivos WAV.
- Cámara en tercera persona que sigue al auto: Camera Controls.
- Control táctil en el celular: nipplejs.

Cómo traerlas:
1. Usá el servidor MCP "${MCP_NAME}" (${MCP_URL}). Si no está conectado, leé ${LLMS_URL} y seguí sus links.
2. get_web_libraries te da los archivos exactos para copiar (motor, física, cámara, efectos, sonido, HUD, joystick): en el hub un juego no puede pedir nada a otro sitio, así que copiá cada archivo a la carpeta del juego. search_resources tiene el resto (mundos procedurales, shaders, VFX) y get_mcp_servers, otros servidores (modelos, personajes). Pedime lo que falte.
3. Respetá la licencia de cada una: get_web_libraries y search_resources la dicen. La excepción es LYGIA: su licencia Prosperity es no comercial, así que cambiala por otra cosa en un juego pago.
4. El sandbox del hub bloquea los pedidos afuera, así que un juego subido es de a uno: dejá el multijugador (Trystero) sólo para un juego alojado en tu sitio. Cuidá el tope de tamaño y revisá con check_game antes de darlo por listo.

Qué hacer en el juego: ciclo de día y noche, manejar con lluvia, derrape, rivales con IA, nitro y cámara en tercera persona. Que ande con teclado y con el dedo, en computadora y en celular.

Hacé primero una versión chica que se juegue de punta a punta. Cuando esté, abrí el navegador, jugalo vos mismo, sacá capturas y medí las colisiones, el tacto y el FPS; corregí lo que esté mal y seguí. No reescribas una función que una librería madura ya resuelve.

No gastes plata, no crees cuentas y no publiques nada sin preguntarme.

La forma de combinar y el ejemplo salen de un post de @Linwzot (${LINWZOT_POST}).`
    : `Let's make a web game for Stellar Game Hub by reusing mature open-source components instead of rewriting them.

My idea: ${mine || "a 3D open-world racing game you can play in the browser"}.

The rule is not to rewrite what already exists: for each job, pull in a ready-made library instead of coding it. For a 3D open-world racing game the split is:
- 3D scene and rendering: Three.js.
- Car physics and collisions: Rapier.
- Mountain track and terrain: Procedural Terrains.
- Vegetation: EZ-Tree.
- Visual finish (glow, depth of field, color): Postprocessing.
- Engine, nitro and crash sound: ZzFX, or generate_sound for WAV files.
- A third-person camera that follows the car: Camera Controls.
- Touch controls on a phone: nipplejs.

How to pull them in:
1. Use the MCP server "${MCP_NAME}" (${MCP_URL}). If it isn't connected, read ${LLMS_URL} and follow its links.
2. get_web_libraries gives the exact files to copy (engine, physics, camera, effects, sound, HUD, joystick): inside the hub a game can't load anything from another site, so copy every file into the game's folder. search_resources has the rest (procedural worlds, shaders, VFX) and get_mcp_servers lists other servers (models, characters). Ask me for whatever is missing.
3. Respect each one's license: get_web_libraries and search_resources state it. The exception is LYGIA: its Prosperity license is noncommercial, so swap it for something else in a paid game.
4. The hub's sandbox blocks outside requests, so an uploaded game is single player: keep multiplayer (Trystero) for a game hosted on your own site. Watch the size cap and run check_game before you call it done.

What to build: a day and night cycle, driving in the rain, drifting, AI opponents, nitro and a third-person camera. Make it work with a keyboard and with a thumb, on computer and on phone.

Make a small version first that plays from start to end. When it's there, open the browser, play it yourself, take screenshots and measure collisions, feel and FPS; fix what's wrong and keep going. Don't rewrite a feature a mature library already solves.

Don't spend money, create accounts or publish anything without asking me.

The way to combine them and the example come from a post by @Linwzot (${LINWZOT_POST}).`;
}
