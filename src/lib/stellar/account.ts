import { stellar } from "./config";

/**
 * Lecturas simples contra Horizon. Para una cuenta G... alcanza con el saldo
 * nativo; las smart accounts (C...) no son cuentas clásicas y no tienen saldo
 * en Horizon, así que para esas devolvemos null y la UI no muestra saldo.
 */
export async function getNativeBalance(address: string): Promise<string | null> {
  if (!address.startsWith("G")) return null;
  const res = await fetch(`${stellar.horizonUrl}/accounts/${address}`);
  if (res.status === 404) return "0";
  if (!res.ok) throw new Error(`Horizon respondió ${res.status}`);
  const data = (await res.json()) as { balances: { asset_type: string; balance: string }[] };
  return data.balances.find((b) => b.asset_type === "native")?.balance ?? "0";
}

/** Fondea una cuenta G... de testnet con Friendbot. */
export async function fundWithFriendbot(address: string) {
  const res = await fetch(`${stellar.friendbotUrl}?addr=${encodeURIComponent(address)}`);
  if (!res.ok && res.status !== 400) throw new Error(`Friendbot respondió ${res.status}`);
  // 400 = la cuenta ya estaba fondeada; para el jugador es lo mismo.
}
