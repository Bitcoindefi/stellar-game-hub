import type { ChainInfo, GameManifest, PortInfo } from "./types";

export type Section = "juegos" | "web3";

/**
 * En qué sección va un juego. Es Web3 sólo si el juego mismo toca una cadena
 * (tiene `chain`). Usar el SDK del hub para puntajes no lo vuelve Web3: el
 * perfil y los rankings son del hub.
 */
export function section(game: GameManifest): Section {
  return game.chain ? "web3" : "juegos";
}

export function isWeb3(game: GameManifest) {
  return section(game) === "web3";
}

/** Un juego Web3 que corre en Stellar. */
export function isStellarWeb3(game: GameManifest) {
  return game.chain?.name === "Stellar";
}

/** Un juego Web3 de otra cadena. */
export function isOtherChain(game: GameManifest) {
  return Boolean(game.chain) && game.chain!.name !== "Stellar";
}

/**
 * true si antes de abrirlo hay que confirmar que el jugador tiene 18 años o
 * más: no está confirmado que corra en testnet y sus activos se pueden
 * negociar fuera del juego, o se gasta cripto. Con testnet nada tiene valor
 * real; una red "sin confirmar" se trata como si fuera mainnet.
 */
export function needsAgeGate(game: GameManifest) {
  const chain = game.chain;
  if (!chain || chain.network === "testnet") return false;
  return chain.tradable || chain.spend !== "none";
}

/**
 * true si se puede empezar a jugar sin conectar una wallet. Un juego sin
 * cadena siempre; uno Web3, si la wallet no es obligatoria.
 */
export function playableWithoutWallet(game: GameManifest) {
  return game.chain ? game.chain.wallet !== "required" : true;
}

/** true si se puede jugar sin gastar cripto. */
export function playableWithoutSpending(game: GameManifest) {
  return game.chain ? game.chain.spend !== "required" : true;
}

/** Licencias que obligan a ofrecer el código fuente exacto del build. */
export function isCopyleft(license: string) {
  return /\b(A?GPL)\b/i.test(license);
}

/** true si a un port con licencia GPL o AGPL le falta el link al código exacto. */
export function portSourceMissing(port: PortInfo) {
  return isCopyleft(port.codeLicense) && !port.sourceUrl?.trim();
}

/**
 * Lo que dice el recuadro "Antes de jugar" de una ficha Web3, en orden. Cada
 * entrada es una clave que la página traduce; así el contenido es fijo y no
 * depende de que alguien se acuerde de escribirlo juego por juego.
 */
export type Disclosure =
  | { kind: "chain"; name: string; stellar: boolean }
  | { kind: "network"; network: ChainInfo["network"] }
  | { kind: "wallet"; wallet: ChainInfo["wallet"]; chain: string }
  | { kind: "spend"; spend: ChainInfo["spend"] }
  | { kind: "assets"; nft: boolean; token: boolean; tradable: boolean }
  | { kind: "irreversible" }
  | { kind: "noEarnings" }
  | { kind: "regions"; regions: string[] }
  | { kind: "age" };

export function disclosure(game: GameManifest): Disclosure[] {
  const chain = game.chain;
  if (!chain) return [];
  const nft = chain.assets.includes("nft");
  const token = chain.assets.includes("token");
  return [
    { kind: "chain", name: chain.name, stellar: chain.name === "Stellar" },
    { kind: "network", network: chain.network },
    { kind: "wallet", wallet: chain.wallet, chain: chain.name },
    { kind: "spend", spend: chain.spend },
    { kind: "assets", nft, token, tradable: chain.tradable },
    { kind: "irreversible" },
    { kind: "noEarnings" },
    ...(chain.blockedRegions?.length ? [{ kind: "regions" as const, regions: chain.blockedRegions }] : []),
    ...(needsAgeGate(game) ? [{ kind: "age" as const }] : []),
  ];
}

/** Texto plano sin tildes ni mayúsculas, para comparar en la búsqueda. */
export function normalize(text: string) {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}
