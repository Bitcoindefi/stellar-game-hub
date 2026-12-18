import type { ChainAsset, ChainInfo, GameManifest, OpenSourceInfo } from "./types";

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
 * más:
 *  - tiene premios al azar que se pagan con dinero real (PEGI los califica 16
 *    o 18; hasta que el dueño decida otra cosa, el hub pide 18+), o
 *  - no está confirmado que corra en testnet y sus activos se pueden negociar
 *    fuera del juego, o se gasta cripto. Con testnet nada tiene valor real;
 *    una red "sin confirmar" se trata como si fuera mainnet.
 */
export function needsAgeGate(game: GameManifest) {
  if (game.realMoney?.randomRewards) return true;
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

/**
 * Si los activos de un juego se pueden negociar, cuando su ficha no lo dice.
 * En testnet nada tiene valor; fuera de testnet (o sin confirmar), un NFT o un
 * token se trata como negociable hasta que se compruebe lo contrario.
 */
export function defaultTradable(network: ChainInfo["network"], assets: ChainAsset[]) {
  return network !== "testnet" && assets.some((a) => a === "nft" || a === "token");
}

/**
 * Licencias que obligan a ofrecer el código fuente exacto de lo que se sirve:
 * GPL, AGPL, LGPL y MPL, en cualquier versión y forma de escribirlas
 * ("GPL-3.0-or-later", "GPLv3", "GPL-2.0+", "LGPL-2.1", "MPL-2.0").
 */
export function requiresSourceOffer(license: string) {
  return /(?:^|[^a-z])(?:[al]?gpl|mpl)(?:v?\d|[^a-z]|$)/i.test(license);
}

/** true si a un build alojado con una de esas licencias le falta el link al código exacto. */
export function sourceOfferMissing(info: OpenSourceInfo) {
  return requiresSourceOffer(info.codeLicense) && !info.sourceUrl?.trim();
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
  /** `tradable: null`: la red no está confirmada, así que no se sabe si se venden. */
  | { kind: "assets"; nft: boolean; token: boolean; tradable: boolean | null }
  | { kind: "cryptoPayments" }
  | { kind: "onchainRecords" }
  | { kind: "realMoney"; randomRewards: boolean }
  | { kind: "irreversible" }
  | { kind: "noEarnings" }
  | { kind: "regions"; regions: string[] }
  | { kind: "age" };

export function disclosure(game: GameManifest): Disclosure[] {
  const chain = game.chain;
  if (!chain) return [];
  const has = (asset: ChainAsset) => chain.assets.includes(asset);
  return [
    { kind: "chain", name: chain.name, stellar: chain.name === "Stellar" },
    { kind: "network", network: chain.network },
    { kind: "wallet", wallet: chain.wallet, chain: chain.name },
    { kind: "spend", spend: chain.spend },
    {
      kind: "assets",
      nft: has("nft"),
      token: has("token"),
      tradable: chain.network === "sin confirmar" ? null : chain.tradable,
    },
    ...(has("pagos-cripto") ? [{ kind: "cryptoPayments" as const }] : []),
    ...(has("prueba-zk") || has("estado-onchain") ? [{ kind: "onchainRecords" as const }] : []),
    ...(game.realMoney ? [{ kind: "realMoney" as const, randomRewards: game.realMoney.randomRewards }] : []),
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
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}
