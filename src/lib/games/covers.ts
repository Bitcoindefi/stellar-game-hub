/**
 * Las tapas propias del catálogo, en `public/covers/`. Un juego sin tapa usa su
 * captura (ver screens.ts), y sin captura, la portada generada.
 *
 *  - "svg": dibujada por código (scripts/tapas/tapas.py), para los juegos cuya
 *    pantalla no dice nada de lejos: texto, menús, páginas en blanco.
 *  - "webp": una captura del juego sin su interfaz encima, en dos tamaños
 *    (`<id>.webp` y `<id>-640.webp`).
 *
 * Ninguna lleva palabras de la interfaz: la misma sirve en los dos idiomas.
 */
const COVERS: Record<string, "svg" | "webp"> = {
  "human-vs-bots": "webp",
  "space-tokens": "webp",
  katsociety: "webp",
  runa: "webp",
  martiall: "webp",
  "2048": "svg",
  apagon: "svg",
  panal: "svg",
  "a-dark-room": "svg",
  evolve: "svg",
  "particle-clicker": "svg",
  "cuatro-en-linea": "svg",
  rompecabezas: "svg",
  neverball: "svg",
  "hex-a-hop": "svg",
  passage: "svg",
  pingus: "svg",
  chickenz: "svg",
  zkarcade: "svg",
  kalien: "svg",
  splicers: "svg",
  "zk-mastermind": "svg",
  "lantern-chess": "svg",
  "zk-seep": "svg",
  "zk-scotland-yard": "svg",
  zkombat: "svg",
  "alpha-duel": "svg",
  "battle-zero": "svg",
  "stellar-explorer": "svg",
  "zero-trust": "svg",
  "fren-pet": "svg",
  pixels: "svg",
  "xray-games": "svg",
  "stellar-poker": "svg",
  "cosmic-coder": "svg",
};

export type Cover = { src: string; srcSet?: string };

export const coverIds = Object.keys(COVERS);

export function coverOf(gameId: string): Cover | null {
  const kind = Object.hasOwn(COVERS, gameId) ? COVERS[gameId] : undefined;
  if (!kind) return null;
  const src = `/covers/${gameId}.${kind}`;
  return kind === "svg" ? { src } : { src, srcSet: `/covers/${gameId}-640.webp 640w, ${src} 1600w` };
}
