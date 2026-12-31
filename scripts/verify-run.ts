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
import { chainArcade } from "../src/lib/stellar/arcade-chain";
import { stellar } from "../src/lib/stellar/config";
import { hubSigning, signedCalls } from "../src/lib/stellar/signed-call";
import { tamperRun, type SentRun } from "../src/lib/stellar/verify-run";
import { VERDICTS, checkTransaction, isTransactionHash } from "../src/lib/stellar/verify-tx";

/** Los errores que puede dar una jugada cambiada en el contrato de reglas de cada juego. */
const REJECTIONS: Record<string, Record<string, string>> = {
  "2048": { "5": "a move does not change the board", "6": "there are moves after the end of the game" },
  apagon: { "4": "there are presses after the building went dark", "5": "the building does not end up dark" },
};

/** Le pregunta al contrato de reglas, en una simulación: no se firma ni se guarda nada. */
async function tamper(game: string, sent: SentRun, seed: string, score: number) {
  const { moves, move, from, to } = tamperRun(game, sent);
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
    console.log(`REJECTED by the contract, error ${code}: ${REJECTIONS[game]?.[code] ?? "the run is not valid"}.`);
  }
}

async function main() {
  const args = process.argv.slice(2);
  const hash = args.find((arg) => !arg.startsWith("--"))?.trim().toLowerCase() ?? "";
  if (!isTransactionHash(hash)) throw new Error("usage: pnpm verify:run <transaction hash, 64 hexadecimal characters> [--tamper]");

  const { game, createdAt, sent, check } = await checkTransaction(hash);
  const { outcome, local, stored } = check;
  const rows = {
    Transaction: `${explorerTxUrl(hash)} (${createdAt})`,
    Game: game,
    Player: sent.player,
    Day: `${sent.day} (${new Date(sent.day * 86_400_000).toISOString().slice(0, 10)})`,
    Moves: String(sent.count),
    "Score, replayed here": local ? `${local.score}${local.maxTile ? ` (highest tile ${local.maxTile})` : ""}` : "none",
    "Score in the contract": stored === null ? "none" : String(stored),
  };
  for (const [name, value] of Object.entries(rows)) console.log(`${name.padEnd(22)} ${value}`);
  console.log(`\n${VERDICTS[outcome]}`);
  if (outcome !== "match" && outcome !== "improved") process.exitCode = 1;

  if (args.includes("--tamper") && local && ARCADE_ADDRESSES) {
    const seed = await chainArcade(ARCADE_ADDRESSES).boardSeed(sent.rules, sent.day, sent.player);
    if (seed) await tamper(game, sent, seed, local.score);
  }
}

main().catch((e) => {
  console.error(`Error: ${e instanceof Error ? e.message : e}`);
  process.exitCode = 1;
});
