"use client";

import { stellar } from "./config";

/**
 * Stellar Wallets Kit v2 (API estática). Se importa a demanda porque toca
 * `window` y no tiene sentido cargarlo hasta que alguien quiere conectar.
 */

type KitModule = typeof import("@creit.tech/stellar-wallets-kit/sdk");

let ready: Promise<KitModule["StellarWalletsKit"]> | null = null;

export function loadWalletKit() {
  ready ??= (async () => {
    const [{ StellarWalletsKit }, { defaultModules }, { Networks }] = await Promise.all([
      import("@creit.tech/stellar-wallets-kit/sdk"),
      import("@creit.tech/stellar-wallets-kit/modules/utils"),
      import("@creit.tech/stellar-wallets-kit/types"),
    ]);
    StellarWalletsKit.init({
      modules: defaultModules(),
      network: stellar.network === "testnet" ? Networks.TESTNET : Networks.PUBLIC,
      authModal: { showInstallLabel: true },
      theme: {
        background: "#141418",
        "background-secondary": "#1d1d23",
        "foreground-strong": "#f6f5f1",
        foreground: "#f6f5f1",
        "foreground-secondary": "#a3a3ad",
        primary: "#fdda24",
        "primary-foreground": "#0b0b0d",
        transparent: "rgba(0, 0, 0, 0)",
        lighter: "#26262e",
        light: "#2c2c35",
        "light-gray": "#6c6c78",
        gray: "#a3a3ad",
        danger: "#ff5c5c",
        border: "#2c2c35",
        shadow: "0 24px 64px rgba(0, 0, 0, 0.6)",
        "border-radius": "12px",
        "font-family": "var(--font-inter-tight), system-ui, sans-serif",
      },
    });
    return StellarWalletsKit;
  })();
  return ready;
}

/** Abre el modal del kit y devuelve la dirección G... elegida. */
export async function connectWithWalletKit() {
  const kit = await loadWalletKit();
  const { address } = await kit.authModal();
  return address;
}

/** Le pide a la wallet conectada que firme. Devuelve la transacción firmada, en XDR. */
export async function signWithWalletKit(xdr: string, address: string) {
  const kit = await loadWalletKit();
  const { signedTxXdr } = await kit.signTransaction(xdr, { address, networkPassphrase: stellar.networkPassphrase });
  return signedTxXdr;
}

export async function disconnectWalletKit() {
  if (!ready) return;
  const kit = await ready;
  await kit.disconnect();
}
