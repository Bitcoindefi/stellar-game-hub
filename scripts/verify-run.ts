/**
 * Comprueba una partida verificada sin confiar en el hub.
 *
 *   pnpm verify:run <hash de la transacción>
 *
 * Baja la transacción de testnet, saca las jugadas, las vuelve a jugar en esta
 * máquina y compara el puntaje con el que guardó el contrato. No firma nada ni
 * necesita una cuenta. Sale con código 1 si algo no coincide. Los textos van en
 * inglés porque es la herramienta para quien llega de afuera.
 */
import { rpc } from "@stellar/stellar-sdk";
import { ARCADE_ADDRESSES, explorerTxUrl } from "../src/lib/stellar/arcade";
import { chainArcade, scoreFromEvents } from "../src/lib/stellar/arcade-chain";
import { stellar } from "../src/lib/stellar/config";
import { checkRun, runInTransaction, type Check, type SentRun } from "../src/lib/stellar/verify-run";

const VERDICTS: Record<Check["outcome"], string> = {
  match: "OK. The contract stored this run with the same score.",
  improved: "OK. The contract verified this run with the same score, and later stored a better one by this player that day.",
  unconfirmed: "CANNOT CHECK. The run is legal, but the contract stores another one and the network no longer has the event of this transaction.",
  mismatch: "NOT OK. The contract stored a different score.",
  illegal: "NOT OK. The run is not legal on that board.",
  expired: "CANNOT CHECK. Runs live in the contract for 30 days, and this one is gone.",
};

/** El puntaje que publicó el contrato en esa transacción. El RPC lo guarda unos días. */
async function publishedScore(hash: string, arcade: string, sent: SentRun): Promise<number | null> {
  const tx = await new rpc.Server(stellar.rpcUrl).getTransaction(hash).catch(() => null);
  if (tx?.status !== rpc.Api.GetTransactionStatus.SUCCESS) return null;
  return scoreFromEvents(tx.events.contractEventsXdr.flat(), arcade, sent.player, { ...sent, score: 0 });
}

async function main() {
  const hash = process.argv[2]?.trim().toLowerCase() ?? "";
  if (!/^[0-9a-f]{64}$/.test(hash)) throw new Error("usage: pnpm verify:run <transaction hash, 64 hexadecimal characters>");
  if (!ARCADE_ADDRESSES) throw new Error("the contracts are not deployed yet: src/lib/stellar/arcade.testnet.json has no addresses");

  const response = await fetch(`${stellar.horizonUrl}/transactions/${hash}`, { signal: AbortSignal.timeout(30_000) });
  if (response.status === 404) throw new Error("testnet does not know that transaction");
  if (!response.ok) throw new Error(`Horizon answered ${response.status}`);
  const tx = (await response.json()) as { successful: boolean; envelope_xdr: string; created_at: string };
  if (!tx.successful) throw new Error("that transaction failed, so the contract recorded nothing");

  const sent = runInTransaction(tx.envelope_xdr, hash, ARCADE_ADDRESSES.arcade);
  if (!sent) throw new Error("that transaction does not submit a run to the arcade contract");
  const game = Object.entries(ARCADE_ADDRESSES.rules).find(([, rules]) => rules === sent.rules)?.[0];
  if (game !== "2048") throw new Error(`this tool only knows the rules of 2048, and the run uses ${sent.rules}`);

  const { outcome, local, stored } = await checkRun(chainArcade(ARCADE_ADDRESSES), sent, await publishedScore(hash, ARCADE_ADDRESSES.arcade, sent));
  const rows = {
    Transaction: `${explorerTxUrl(hash)} (${new Date(tx.created_at).toISOString()})`,
    Player: sent.player,
    Day: `${sent.day} (${new Date(sent.day * 86_400_000).toISOString().slice(0, 10)})`,
    Moves: String(sent.count),
    "Score, replayed here": local ? `${local.score} (highest tile ${local.maxTile})` : "none",
    "Score in the contract": stored === null ? "none" : String(stored),
  };
  for (const [name, value] of Object.entries(rows)) console.log(`${name.padEnd(22)} ${value}`);
  console.log(`\n${VERDICTS[outcome]}`);
  if (outcome !== "match" && outcome !== "improved") process.exitCode = 1;
}

main().catch((e) => {
  console.error(`Error: ${e instanceof Error ? e.message : e}`);
  process.exitCode = 1;
});
