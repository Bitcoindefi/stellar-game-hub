"use client";

import { passkeyConfig, stellar } from "./config";

/**
 * Cuenta con passkey (smart account de OpenZeppelin vía smart-account-kit).
 * El jugador no instala nada: la "wallet" es un contrato C... controlado por
 * la huella o el PIN del dispositivo. El relayer paga el deploy en testnet.
 */

type SakModule = typeof import("smart-account-kit");
type Kit = InstanceType<SakModule["SmartAccountKit"]>;

let kitPromise: Promise<Kit> | null = null;

function loadKit() {
  kitPromise ??= (async () => {
    const { SmartAccountKit, IndexedDBStorage } = await import("smart-account-kit");
    return new SmartAccountKit({
      rpcUrl: stellar.rpcUrl,
      networkPassphrase: stellar.networkPassphrase,
      accountWasmHash: passkeyConfig.accountWasmHash,
      webauthnVerifierAddress: passkeyConfig.webauthnVerifierAddress,
      relayerUrl: passkeyConfig.relayerUrl || undefined,
      rpName: passkeyConfig.rpName,
      storage: new IndexedDBStorage(),
    });
  })();
  return kitPromise;
}

export function passkeysSupported() {
  return typeof window !== "undefined" && "PublicKeyCredential" in window;
}

/** Crea una passkey nueva y despliega su smart account. Devuelve el C... */
export async function createPasskeyAccount(userName: string) {
  const kit = await loadKit();
  const result = await kit.createWallet(passkeyConfig.rpName, userName, { autoSubmit: true });
  if (result.submitResult && !result.submitResult.success) {
    throw new Error("No se pudo desplegar la cuenta en testnet. Probá de nuevo en un rato.");
  }
  return result.contractId;
}

/** Entra con una passkey existente (pide elegirla si no hay sesión guardada). */
export async function loginWithPasskey() {
  const kit = await loadKit();
  const result = await kit.connectWallet({ prompt: true });
  if (!result) throw new Error("No se eligió ninguna passkey.");
  return result.contractId;
}

/** Restaura la sesión guardada sin pedir nada. Devuelve null si no hay. */
export async function restorePasskeySession() {
  const kit = await loadKit();
  const result = await kit.connectWallet();
  return result?.contractId ?? null;
}

export async function logoutPasskey() {
  if (!kitPromise) return;
  const kit = await kitPromise;
  await kit.disconnect();
}
