"use client";

/**
 * Entrar con Cosmos: conecta la Cosmos Pay Wallet (wallet no custodial de
 * CosmosPay) y devuelve su cuenta G... de Stellar.
 *
 * Llega por dos caminos y el SDK resuelve cuál: si está la extensión, usa el
 * `window.cosmosWallet` que inyecta; si no, carga la wallet hosteada desde
 * `walletUrl` y la aprobación se hace en la ventana de la propia wallet, en su
 * origen. No hace falta instalar nada ni ninguna API key.
 */

import { HubError } from "./errors";

export const COSMOS_WALLET_URL =
  process.env.NEXT_PUBLIC_COSMOS_WALLET_URL ?? "https://cosmospay.lat/wallet";

let sdk: Promise<typeof import("@cosmosapp/pay_sdk/web")> | null = null;

/** Precarga el SDK (al abrir el diálogo) para que el clic abra la ventana sin demora. */
export function preloadCosmos() {
  sdk ??= import("@cosmosapp/pay_sdk/web");
  return sdk;
}

export async function connectCosmosWallet() {
  const { resolveProvider } = await preloadCosmos();
  const provider = await resolveProvider({ walletUrl: COSMOS_WALLET_URL });
  if (!provider) {
    throw new HubError("cosmos_blocked");
  }
  const { address } = await provider.getAddress();
  if (!address?.startsWith("G")) throw new HubError("cosmos_no_account");
  return address;
}
