import * as game2048 from "./fichas/2048";
import * as aDarkRoom from "./fichas/a-dark-room";
import * as cuatroEnLinea from "./fichas/cuatro-en-linea";
import * as evolve from "./fichas/evolve";
import * as neverball from "./fichas/neverball";
import * as panal from "./fichas/panal";
import * as particleClicker from "./fichas/particle-clicker";
import * as rompecabezas from "./fichas/rompecabezas";
import type { GameManifest, GameText } from "./types";

/**
 * Juegos open source que ya son web y que el hub sirve desde
 * `public/games/<id>/`, copiados por `ports/web-imports/import.py` desde su
 * repositorio original en un commit exacto. Cada carpeta trae las licencias,
 * un UPSTREAM.txt (repositorio, commit, cambios y cómo rehacerlo) y, si el
 * hub cambió algo, hub-changes.patch con el diff exacto.
 *
 * Van en "Juegos" (no tocan ninguna cadena) y con `origin: "third-party"`:
 * no los portamos, sólo los alojamos. Revisado el 2026-12-18:
 *  - Sin analytics, sin anuncios y sin links a tiendas: el hub los saca.
 *  - Tower Game (iamkun/tower_game) quedó afuera: es un clon declarado de un
 *    juego comercial y sus gráficos, su música y su fuente no dicen de dónde
 *    salen.
 *
 * Cada uno tiene su ficha en `fichas/<id>.ts`; acá sólo va el orden.
 */
export const openSourceGames: GameManifest[] = [
  game2048.game,
  panal.game,
  aDarkRoom.game,
  evolve.game,
  particleClicker.game,
  cuatroEnLinea.game,
  rompecabezas.game,
  neverball.game,
];

/**
 * Sus textos en inglés (ver i18n.ts). Además de los de siempre, lo que en
 * español lleva palabras: el título, el nombre del autor, el titular y las
 * aclaraciones de licencia.
 */
export const OPEN_SOURCE_EN: Record<string, GameText> = {
  "2048": game2048.en,
  panal: panal.en,
  "a-dark-room": aDarkRoom.en,
  evolve: evolve.en,
  "particle-clicker": particleClicker.en,
  "cuatro-en-linea": cuatroEnLinea.en,
  rompecabezas: rompecabezas.en,
  neverball: neverball.en,
};
