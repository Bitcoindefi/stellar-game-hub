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
  | { type: "sgh:open"; url: string };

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

export function parseHubMessage(data: unknown): HubMessage | null {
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
    default:
      return null;
  }
}
