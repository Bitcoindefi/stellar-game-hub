import { needsAgeGate, section } from "./labels";
import type { GameManifest } from "./types";

/**
 * El aviso antes de abrir un juego Web3. Se muestra una sola vez por juego y
 * se recuerda en el navegador. Si el juego pide confirmar 18+ (`needsAgeGate`),
 * el aviso no se da por visto hasta que el jugador lo confirma; y si un juego
 * que ya se había visto pasa a pedirlo (por ejemplo, porque cambió a
 * mainnet), el aviso vuelve a aparecer.
 */
export const WEB3_NOTICE_KEY = "sgh:web3-avisos";

/** "visto": leyó el aviso. "18": además confirmó que tiene 18 años o más. */
export type NoticeAck = "visto" | "18";
export type NoticeAcks = Record<string, NoticeAck>;

export type GateStatus = "open" | "notice" | "age";

/** Lee lo guardado. Cualquier cosa que no sea un objeto con esos valores se descarta. */
export function parseAcks(raw: string | null): NoticeAcks {
  if (!raw) return {};
  try {
    const data: unknown = JSON.parse(raw);
    if (!data || typeof data !== "object" || Array.isArray(data)) return {};
    const out: NoticeAcks = {};
    for (const [id, value] of Object.entries(data)) {
      if (value === "visto" || value === "18") out[id] = value;
    }
    return out;
  } catch {
    return {};
  }
}

/** Qué hay que mostrar antes de abrir el juego. */
export function gateStatus(game: GameManifest, acks: NoticeAcks): GateStatus {
  if (section(game) !== "web3") return "open";
  const ack = acks[game.id];
  if (needsAgeGate(game)) return ack === "18" ? "open" : "age";
  return ack ? "open" : "notice";
}

/** Lo guardado, con el aviso de este juego dado por visto. */
export function acknowledge(acks: NoticeAcks, game: GameManifest, adult: boolean): NoticeAcks {
  if (needsAgeGate(game) && !adult) return acks;
  return { ...acks, [game.id]: adult ? "18" : "visto" };
}
