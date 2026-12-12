import type { GameManifest } from "./types";

/**
 * true si se puede empezar a jugar sin conectar una wallet ni pagar nada. Para
 * un juego de Stellar, que la wallet no sea obligatoria; para uno de otra
 * cadena, que se pueda empezar gratis.
 */
export function playableWithoutWallet(game: GameManifest) {
  if (game.web3) return game.web3.access === "free";
  return game.stellar?.wallet !== "required";
}

/** Texto plano sin tildes ni mayúsculas, para comparar en la búsqueda. */
export function normalize(text: string) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}
