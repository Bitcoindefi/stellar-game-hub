"use client";

import { passkeyConfig, stellar } from "./config";
import { HubError } from "./errors";
import type { Payload, RelayResult } from "./payer";

/**
 * Cuenta con passkey (smart account de OpenZeppelin vía smart-account-kit).
 * El jugador no instala nada: la "wallet" es un contrato C... controlado por
 * la huella o el PIN del dispositivo. El relayer paga el deploy en testnet.
 */

type SakModule = typeof import("smart-account-kit");
type Kit = InstanceType<SakModule["SmartAccountKit"]>;

type Storage = InstanceType<SakModule["IndexedDBStorage"]>;

let kitPromise: Promise<Kit> | null = null;
let storage: Storage | null = null;

function loadKit() {
  kitPromise ??= (async () => {
    const { SmartAccountKit, IndexedDBStorage } = await import("smart-account-kit");
    storage = new IndexedDBStorage();
    return new SmartAccountKit({
      rpcUrl: stellar.rpcUrl,
      networkPassphrase: stellar.networkPassphrase,
      accountWasmHash: passkeyConfig.accountWasmHash,
      webauthnVerifierAddress: passkeyConfig.webauthnVerifierAddress,
      relayerUrl: passkeyConfig.relayerUrl || undefined,
      rpName: passkeyConfig.rpName,
      storage,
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
  if (result.submitResult?.success) return result.contractId;
  // Con un hash, el relayer la mandó y falló o tardó: no se crea otra encima.
  if (result.submitResult?.hash || !result.relayerPayload) throw new HubError("passkey_deploy");
  return deployWithoutRelayer(kit, result.credentialId, result.contractId, result.relayerPayload);
}

/**
 * El relayer no quiso crear la cuenta (el público de testnet acepta sólo los
 * sitios de su lista): la despliega la cuenta descartable de payer.ts, con la
 * misma autorización. La passkey ya está creada, así que no se pide otra.
 */
async function deployWithoutRelayer(kit: Kit, credentialId: string, contractId: string, payload: Payload) {
  try {
    const [{ payAndSend }, { rpc }] = await Promise.all([import("./payer"), import("@stellar/stellar-sdk")]);
    const server = new rpc.Server(stellar.rpcUrl);
    const hash = await payAndSend(server, payload, null);
    const tx = await server.pollTransaction(hash, { attempts: 30, sleepStrategy: () => 1500 });
    if (tx.status !== rpc.Api.GetTransactionStatus.SUCCESS) throw new Error(`despliegue ${tx.status}`);
    // Lo que el kit anota cuando despliega él: con esto reconoce la cuenta.
    await storage?.update(credentialId, {
      deploymentStatus: "deployed",
      deploymentError: undefined,
      deploymentTransactionHash: hash,
      creationTransactionHash: hash,
      creationLedger: tx.ledger,
    });
    await kit.connectWallet({ credentialId, contractId });
    return contractId;
  } catch (e) {
    console.info(e);
    throw new HubError("passkey_deploy");
  }
}

/** Una llamada a la propia smart account, ya simulada: lo que necesita el kit para firmarla. */
export type SimulatedCall = {
  /** La transacción armada, en XDR base64. */
  tx: string;
  simulationResult: { auth: string[]; retval: string };
  simulationTransactionData: string;
};

/**
 * Firma con la passkey la autorización de `execute` y devuelve la llamada lista
 * para que otro pague la comisión. Pide la huella (o la cara, o el PIN) una sola
 * vez: el kit la pide por cada autorización, y acá hay una.
 *
 * El kit trae su propia copia del SDK de Stellar (la 16; el hub usa la 17), así
 * que de un lado al otro sólo pasa texto XDR. `signAdmin` es el camino del kit
 * para firmar un `execute`; el genérico lo rechaza.
 */
export async function authorizeWithPasskey(account: string, call: SimulatedCall, expiration: number): Promise<Payload> {
  const kit = await loadKit();
  // Tras recargar la página la sesión se restaura sola, sin pedir nada.
  if (kit.contractId !== account) await kit.connectWallet().catch(() => null);
  if (kit.contractId !== account || !kit.wallet) throw new HubError("passkey_session");
  const transaction = kit.wallet.txFromJSON<null>(JSON.stringify({ method: "execute", ...call }));
  const signed = await kit.signAdmin(transaction, { expiration });
  const operation = signed.built?.operations[0];
  if (operation?.type !== "invokeHostFunction") throw new HubError("passkey_session");
  return { func: operation.func.toXDR("base64"), auth: (operation.auth ?? []).map((entry) => entry.toXDR("base64")) };
}

/** Le pide al relayer que mande y pague una llamada ya firmada. */
export async function relayWithKit(payload: Payload): Promise<RelayResult> {
  const { relayer } = await loadKit();
  if (!relayer) return { state: "refused", detail: "sin relayer" };
  const result = await relayer.send(payload.func, payload.auth, { timeout: 40_000 });
  const detail = `${result.errorCode ?? ""} ${result.error ?? ""}`.trim();
  if (result.success && /^[0-9a-f]{64}$/i.test(result.hash ?? "")) return { state: "sent", hash: result.hash as string };
  return { state: result.success || result.errorCode === "TIMEOUT" ? "silent" : "refused", detail };
}

/** Entra con una passkey existente (pide elegirla si no hay sesión guardada). */
export async function loginWithPasskey() {
  const kit = await loadKit();
  const result = await kit.connectWallet({ prompt: true });
  if (!result) throw new HubError("passkey_none");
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
