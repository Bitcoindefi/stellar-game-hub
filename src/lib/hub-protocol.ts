import { isMoveCount, isPackedMoves } from "./daily/moves";

/**
 * Mensajes que un juego le manda al hub por postMessage (ver
 * public/sdk/hub-sdk.js). El hub contesta "sgh:ready" con
 * `{ type: "sgh:init", player: { name, address }, gameId }` sólo si el juego
 * tiene `sdk: true`, y nunca con targetOrigin "*" (ver `initRoute` y
 * `frameMessageDecision` en games/frame-policy.ts). Todo lo que
 * llega de un iframe es dato no confiable: acá se valida la forma y se
 * descarta lo que no encaja.
 */
export type HubMessage =
  | { type: "sgh:ready" }
  | { type: "sgh:score"; value: number }
  | { type: "sgh:achievement"; id: string }
  | { type: "sgh:gameover"; score?: number }
  /** Guarda el puntaje como marca sin terminar la partida (juegos sin "game over"). */
  | { type: "sgh:record"; score: number }
  /**
   * Abrir un link en una pestaña nueva. Lo manda public/sdk/hosted-shim.js:
   * el iframe de un build alojado no puede abrir pestañas. Sólo http(s), sin
   * usuario ni contraseña en la URL.
   */
  | { type: "sgh:open"; url: string }
  | RunMessage;

/**
 * La partida del día, entera: `moves` son las jugadas empaquetadas en base64url
 * sin relleno (docs/verified-runs.md). `score` es sólo lo que el juego dice: el
 * hub la vuelve a jugar antes de creerle.
 */
export type RunMessage = { type: "sgh:run"; day: number; moves: string; count: number; score: number };

/**
 * El hub le avisa al juego que el contrato confirmó la partida que mandó, con
 * el puntaje que calculó. `count` son sus jugadas: con el puntaje solo, dos
 * partidas del mismo día se podrían confundir. `simulated` va sólo con el arcade
 * falso: ahí no la confirmó ningún contrato, y el juego lo tiene que decir. Es
 * sólo para mostrarlo: el juego no decide nada con esto.
 */
export type VerifiedMessage = { type: "sgh:verified"; day: number; count: number; score: number; simulated?: true };

/** El tablero del día de un jugador, adentro de "sgh:init". */
export type DailyInit = { day: number; seed: string; closesAt: number };

/** Una partida para volver a ver, adentro de "sgh:init". */
export type ReplayInit = { seed: string; moves: string; count: number; player: string };

export type HubInit = {
  type: "sgh:init";
  player: { name: string; address: string | null };
  gameId: string;
  /** Sólo para un juego con partidas verificadas; null si no se abrió en ese modo. */
  daily?: DailyInit | null;
  replay?: ReplayInit | null;
};

/**
 * El "sgh:init" de un juego. `verified` dice si el juego tiene partidas
 * verificadas: a los demás no se les manda ni la clave, y reciben lo de siempre.
 */
export function hubInit(
  base: Pick<HubInit, "player" | "gameId">,
  verified: boolean,
  { daily = null, replay = null }: { daily?: DailyInit | null; replay?: ReplayInit | null } = {},
): HubInit {
  const init: HubInit = { type: "sgh:init", player: base.player, gameId: base.gameId };
  return verified ? { ...init, daily, replay } : init;
}

/** Un puntaje válido: número finito y no negativo. */
function isScore(n: unknown): n is number {
  return typeof n === "number" && Number.isFinite(n) && n >= 0;
}

/** La URL normalizada si es un link web que el hub puede abrir; si no, null. */
export function openableUrl(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > 2048) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (url.username || url.password) return null;
    return url.href;
  } catch {
    return null;
  }
}

/** `gameId`: de qué juego viene. Sin él no se acepta ninguna partida: cuánto ocupa una jugada depende del juego. */
export function parseHubMessage(data: unknown, gameId?: string): HubMessage | null {
  if (!data || typeof data !== "object") return null;
  const m = data as Record<string, unknown>;
  switch (m.type) {
    case "sgh:ready":
      return { type: "sgh:ready" };
    case "sgh:score":
      return isScore(m.value) ? { type: "sgh:score", value: m.value } : null;
    case "sgh:achievement":
      return typeof m.id === "string" && m.id.length > 0 && m.id.length <= 64 ? { type: "sgh:achievement", id: m.id } : null;
    case "sgh:record":
      return isScore(m.score) ? { type: "sgh:record", score: m.score } : null;
    case "sgh:gameover":
      return { type: "sgh:gameover", score: isScore(m.score) ? m.score : undefined };
    case "sgh:open": {
      const url = openableUrl(m.url);
      return url ? { type: "sgh:open", url } : null;
    }
    case "sgh:run": {
      const { day, moves, count, score } = m;
      if (gameId === undefined || !Number.isInteger(day) || (day as number) < 0 || !isMoveCount(gameId, count) || !isPackedMoves(gameId, moves, count)) return null;
      if (!isScore(score) || !Number.isInteger(score)) return null;
      return { type: "sgh:run", day: day as number, moves, count, score };
    }
    default:
      return null;
  }
}
