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
