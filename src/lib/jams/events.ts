import type { Locale } from "@/lib/i18n/config";
import events from "./events.json";

/**
 * Game jams y hackathons donde presentar un juego. Los datos están en events.json,
 * y se cargan a mano: cada uno se leyó en la página del evento, y
 * `pnpm check:jams` vuelve a comparar las fechas.
 * Los que terminan dejan de mostrarse solos (ver when.ts), así que una lista sin
 * mantener se vacía, pero nunca ofrece algo que ya cerró.
 */

export const JAM_KINDS = ["jam", "hackathon"] as const;
export type JamKind = (typeof JAM_KINDS)[number];

/**
 * Qué dicen sus reglas de la IA. `required`: hay que usarla. `allowed`: se puede.
 * `code-only`: no en el arte ni el audio. `banned`: nada generado. Sin el dato
 * confirmado en sus reglas, no se pone.
 */
export const AI_RULES = ["required", "allowed", "code-only", "banned"] as const;
export type AiRule = (typeof AI_RULES)[number];

type Both = Record<Locale, string>;

export type Jam = {
  id: string;
  name: string;
  kind: JamKind;
  host: string;
  /** La página del evento, donde están las reglas y la inscripción. */
  url: string;
  /**
   * Cuándo se puede entregar, en UTC. Con sólo la fecha, el evento dura días
   * enteros y cada lugar pone su hora.
   */
  starts: string;
  ends: string;
  about: Both;
  /** Dónde, si no es en línea. */
  place?: Both;
  prize?: Both;
  ai?: AiRule;
  /** Pide o prefiere un juego que ande en el navegador, como los del hub. */
  web?: true;
};

/** Los que se hacen siempre, y todavía no dijeron su próxima fecha. */
export type PendingJam = Pick<Jam, "id" | "name" | "kind" | "host" | "url" | "about" | "ai" | "web"> & { usually: Both };

// Un .json no guarda los tipos exactos: su forma la cuida tests/jams.test.ts.
/** Cuándo se leyeron todos por última vez. */
export const JAMS_CHECKED_ON = events.checkedOn;
export const JAMS = events.jams as readonly Jam[];
export const PENDING_JAMS = events.pending as readonly PendingJam[];
