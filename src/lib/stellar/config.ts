/**
 * Configuración de red. El hub arranca en testnet: nada de lo que hace el v1
 * (login, perfil, fondeo con Friendbot) necesita dinero real.
 *
 * Los valores de smart accounts son los de stellar-accounts v0.8.0 en testnet
 * (README de smart-account-kit 0.10). Si se cambia `accountWasmHash`, las
 * wallets ya creadas con el hash anterior dejan de conectar salvo que se
 * agregue a `acceptedWasmHashes`.
 */

export const stellar = {
  network: "testnet" as const,
  networkPassphrase: "Test SDF Network ; September 2015",
  rpcUrl: process.env.NEXT_PUBLIC_STELLAR_RPC_URL ?? "https://soroban-testnet.stellar.org",
  horizonUrl: process.env.NEXT_PUBLIC_STELLAR_HORIZON_URL ?? "https://horizon-testnet.stellar.org",
  friendbotUrl: "https://friendbot.stellar.org",
  explorerUrl: "https://stellar.expert/explorer/testnet",
};

export const passkeyConfig = {
  accountWasmHash:
    process.env.NEXT_PUBLIC_SAK_ACCOUNT_WASM_HASH ??
    "c514d35ea67eaea9bfc1fb3327854c0c06111bc1ddebd4fe217c504c1004b9e1",
  webauthnVerifierAddress:
    process.env.NEXT_PUBLIC_SAK_WEBAUTHN_VERIFIER ??
    "CC7EKIHQP3TN4CARQDND6CEOY2UXLWWC2X5GHTD5NLAT7BG5GPZIOM3F",
  // Proxy público de testnet que reenvía al OpenZeppelin Relayer: paga las fees
  // del deploy de la smart account. En mainnet hay que poner uno propio.
  relayerUrl:
    process.env.NEXT_PUBLIC_SAK_RELAYER_URL ??
    "https://smart-account-relayer-proxy.sdf-ecosystem.workers.dev",
  nativeTokenContract: "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC",
  rpName: "Stellar Game Hub",
};

export function shortAddress(address: string, size = 4) {
  if (address.length <= size * 2 + 1) return address;
  return `${address.slice(0, size)}…${address.slice(-size)}`;
}

export function explorerAccountUrl(address: string) {
  const kind = address.startsWith("C") ? "contract" : "account";
  return `${stellar.explorerUrl}/${kind}/${address}`;
}
