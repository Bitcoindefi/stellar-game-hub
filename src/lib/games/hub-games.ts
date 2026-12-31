import * as apagon from "./fichas/apagon";
import * as humanVsBots from "./fichas/human-vs-bots";
import * as katsociety from "./fichas/katsociety";
import * as martiall from "./fichas/martiall";
import * as runa from "./fichas/runa";
import * as spaceTokens from "./fichas/space-tokens";
import type { GameManifest, GameText } from "./types";

/**
 * Los juegos propios del hub, cada uno con su ficha en `fichas/<id>.ts`; acá
 * sólo va el orden. Cada juego está en la sección que corresponde a lo que
 * hace el juego mismo: su ficha dice por qué.
 */
export const hubGames: GameManifest[] = [runa.game, humanVsBots.game, katsociety.game, spaceTokens.game, martiall.game, apagon.game];

/** Sus textos en inglés (ver i18n.ts). */
export const HUB_GAMES_EN: Record<string, GameText> = {
  runa: runa.en,
  "human-vs-bots": humanVsBots.en,
  katsociety: katsociety.en,
  "space-tokens": spaceTokens.en,
  martiall: martiall.en,
  apagon: apagon.en,
};
