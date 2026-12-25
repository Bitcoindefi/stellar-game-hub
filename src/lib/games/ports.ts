import * as hexAHop from "./fichas/hex-a-hop";
import * as passage from "./fichas/passage";
import * as pingus from "./fichas/pingus";
import type { GameManifest, GameText } from "./types";

export { HEXAHOP_LICENSE } from "./fichas/hex-a-hop";
export { PORTS_COMMIT, portScriptsUrl, portServedScripts } from "./port-scripts";

/**
 * Ports web no oficiales: juegos open source que sólo salían para escritorio
 * y que compilamos a web nosotros, con Emscripten y en un solo hilo (sin
 * SharedArrayBuffer ni COOP/COEP). El build está en `public/games/<id>/` y
 * todo lo que hace falta para rehacerlo (script, parches, shell, pre.js y
 * UPSTREAM.txt) en `ports/<id>/` del repo del hub. El código del original no
 * se sube: se enlaza su commit exacto (decisión del dueño, 2026-12-18).
 *
 * Van en "Juegos" (no tocan ninguna cadena), con `origin: "port"`: la ficha y
 * /creditos dicen "Port web no oficial". Guardan en IndexedDB (IDBFS), así
 * que las partidas quedan entre visitas sólo desde el origen de juegos
 * (`NEXT_PUBLIC_GAMES_ORIGIN`); con origen opaco se juegan igual, sin guardar.
 *
 * Cada uno tiene su ficha en `fichas/<id>.ts`; acá sólo va el orden.
 */
export const portGames: GameManifest[] = [hexAHop.game, passage.game, pingus.game];

/** Sus textos en inglés (ver i18n.ts), con los campos de licencia que en español llevan palabras. */
export const PORTS_EN: Record<string, GameText> = {
  "hex-a-hop": hexAHop.en,
  passage: passage.en,
  pingus: pingus.en,
};
