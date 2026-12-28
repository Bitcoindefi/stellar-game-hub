/**
 * Comprueba una partida verificada sin confiar en el hub.
 *
 *   pnpm verify:run <hash de la transacción>
 *   pnpm verify:run <hash> --tamper   # cambia una jugada y se la manda al contrato
 *
 * Baja la transacción de testnet, saca las jugadas, las vuelve a jugar en esta
 * máquina y compara el puntaje con el que guardó el contrato. No firma nada ni
 * necesita una cuenta. Sale con código 1 si algo no coincide. Los textos van en
 * inglés porque es la herramienta para quien llega de afuera.
 */
import { nativeToScVal, rpc, xdr } from "@stellar/stellar-sdk";
import { movesFromText } from "../src/lib/daily/moves";
import { ARCADE_ADDRESSES, explorerTxUrl } from "../src/lib/stellar/arcade";
import { chainArcade, scoreFromEvents } from "../src/lib/stellar/arcade-chain";
import { stellar } from "../src/lib/stellar/config";
import { hubSigning, signedCalls } from "../src/lib/stellar/signed-call";
import { checkRun, runInTransaction, tamperRun, type Check, type SentRun } from "../src/lib/stellar/verify-run";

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

/** Los errores de `rules-2048` que puede dar una jugada cambiada (contracts/rules-2048/src/lib.rs). */
const REJECTIONS: Record<string, string> = { "5": "a move does not change the board", "6": "there are moves after the end of the game" };

/** Le pregunta al contrato de reglas, en una simulación: no se firma ni se guarda nada. */
async function tamper(sent: SentRun, seed: string, score: number) {
  const { moves, move, from, to } = tamperRun(sent);
  console.log(`\nSame run, with move ${move} changed from ${from} to ${to}. Asking the rules contract on testnet...`);
  const calls = signedCalls(new rpc.Server(stellar.rpcUrl), hubSigning, (message) => new Error(message));
  try {
    const answer = await calls.read(sent.rules, "replay", [
      xdr.ScVal.scvBytes(Buffer.from(seed, "hex")),
      xdr.ScVal.scvBytes(Buffer.from(movesFromText(moves))),
      nativeToScVal(sent.count, { type: "u32" }),
    ]);
    console.log(`ANOTHER GAME. The contract works out ${(answer as { score: bigint }).score} points, not ${score}.`);
  } catch (e) {
    const code = /Error\(Contract, #(\d+)\)/.exec(e instanceof Error ? e.message : String(e))?.[1];
    if (!code) throw e;
    console.log(`REJECTED by the contract, error ${code}: ${REJECTIONS[code] ?? "the run is not valid"}.`);
  }
}

async function main() {
  const args = process.argv.slice(2);
  const hash = args.find((arg) => !arg.startsWith("--"))?.trim().toLowerCase() ?? "";
  if (!/^[0-9a-f]{64}$/.test(hash)) throw new Error("usage: pnpm verify:run <transaction hash, 64 hexadecimal characters> [--tamper]");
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

  const arcade = chainArcade(ARCADE_ADDRESSES);
  const { outcome, local, stored } = await checkRun(arcade, sent, await publishedScore(hash, ARCADE_ADDRESSES.arcade, sent));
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

  if (args.includes("--tamper") && local) {
    const seed = await arcade.boardSeed(sent.rules, sent.day, sent.player);
    if (seed) await tamper(sent, seed, local.score);
  }
}

main().catch((e) => {
  console.error(`Error: ${e instanceof Error ? e.message : e}`);
  process.exitCode = 1;
});
