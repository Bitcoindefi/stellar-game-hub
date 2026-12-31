import { rpc } from "@stellar/stellar-sdk";
import { ARCADE_ADDRESSES } from "./arcade";
import { chainArcade, scoreFromEvents } from "./arcade-chain";
import { stellar } from "./config";
import { checkRun, runInTransaction, type Check, type SentRun } from "./verify-run";

/**
 * Comprueba la partida de una transacción de testnet sin confiar en el hub: la
 * baja de la red, vuelve a jugar las jugadas acá y compara con lo que guardó el
 * contrato. Lo usan `pnpm verify:run` y la herramienta `verify_run` del servidor
 * MCP. Los textos van en inglés: los lee gente y agentes de afuera.
 */

export const VERDICTS: Record<Check["outcome"], string> = {
  match: "OK. The contract stored this run with the same score.",
  improved: "OK. The contract verified this run with the same score, and later stored a better one by this player that day.",
  unconfirmed: "CANNOT CHECK. The run is legal, but the contract stores another one and the network no longer has the event of this transaction.",
  mismatch: "NOT OK. The contract stored a different score.",
  illegal: "NOT OK. The run is not legal on that board.",
  expired: "CANNOT CHECK. Runs live in the contract for 30 days, and this one is gone.",
};

/** Por qué no hay nada que comprobar: el hash está mal o esa transacción no manda una partida. */
export class NotARun extends Error {}

export type CheckedTransaction = { hash: string; game: string; createdAt: string; sent: SentRun; check: Check };

export const isTransactionHash = (text: string) => /^[0-9a-f]{64}$/.test(text);

/** El puntaje que publicó el contrato en esa transacción. El RPC lo guarda unos días. */
async function publishedScore(hash: string, arcade: string, sent: SentRun): Promise<number | null> {
  const tx = await new rpc.Server(stellar.rpcUrl).getTransaction(hash).catch(() => null);
  if (tx?.status !== rpc.Api.GetTransactionStatus.SUCCESS) return null;
  return scoreFromEvents(tx.events.contractEventsXdr.flat(), arcade, sent.player, { ...sent, score: 0 });
}

export async function checkTransaction(hash: string): Promise<CheckedTransaction> {
  if (!ARCADE_ADDRESSES) throw new NotARun("the contracts are not deployed yet: src/lib/stellar/arcade.testnet.json has no addresses");
  const response = await fetch(`${stellar.horizonUrl}/transactions/${hash}`, { signal: AbortSignal.timeout(30_000) });
  if (response.status === 404) throw new NotARun("testnet does not know that transaction");
  if (!response.ok) throw new Error(`Horizon answered ${response.status}`);
  const tx = (await response.json()) as { successful: boolean; envelope_xdr: string; created_at: string };
  if (!tx.successful) throw new NotARun("that transaction failed, so the contract recorded nothing");

  const sent = runInTransaction(tx.envelope_xdr, hash, ARCADE_ADDRESSES.arcade);
  if (!sent) throw new NotARun("that transaction does not submit a run to the arcade contract");
  const game = Object.entries(ARCADE_ADDRESSES.rules).find(([, rules]) => rules === sent.rules)?.[0];
  if (!game) throw new NotARun(`the hub does not know the rules of that game: ${sent.rules}`);

  const check = await checkRun(chainArcade(ARCADE_ADDRESSES), game, sent, await publishedScore(hash, ARCADE_ADDRESSES.arcade, sent));
  return { hash, game, createdAt: new Date(tx.created_at).toISOString(), sent, check };
}
