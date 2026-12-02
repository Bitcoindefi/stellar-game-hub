import type { GameManifest } from "./types";

/** true si se puede empezar a jugar sin conectar una wallet. */
export function playableWithoutWallet(game: GameManifest) {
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
