import type { GameManifest } from "./types";

/** Qué pide el juego para jugar, en palabras del jugador. */
export function walletLabel(game: GameManifest): string | null {
  switch (game.stellar?.wallet) {
    case "required":
      return "Pide wallet";
    case "optional":
      return "Wallet opcional";
    case "none":
      return "Sin wallet";
    default:
      return null;
  }
}

/** true si se puede empezar a jugar sin conectar una wallet. */
export function playableWithoutWallet(game: GameManifest) {
  return game.stellar?.wallet !== "required";
}

export function networkLabel(game: GameManifest): string | null {
  switch (game.stellar?.network) {
    case "testnet":
      return "Testnet";
    case "mainnet":
      return "Mainnet";
    case "sin confirmar":
      return "Red sin confirmar";
    default:
      return null;
  }
}

export const ORIENTATION_LABEL: Record<GameManifest["orientation"], string> = {
  any: "Cualquier orientación",
  landscape: "Mejor en horizontal",
  portrait: "Mejor en vertical",
};

/** Texto plano sin tildes ni mayúsculas, para comparar en la búsqueda. */
export function normalize(text: string) {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}
