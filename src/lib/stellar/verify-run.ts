import { Address, FeeBumpTransaction, TransactionBuilder, scValToNative } from "@stellar/stellar-sdk";
import { movesToText, replayRun, type LocalReplay } from "@/lib/daily/moves";
import type { Arcade } from "./arcade";
import { stellar } from "./config";

/**
 * Comprobar una partida sin confiar en el hub (`pnpm verify:run`): saca las
 * jugadas de la transacción, tal como quedaron en la red, las vuelve a jugar en
 * esta máquina y compara con lo que guardó el contrato.
 */

/** Lo que la transacción le mandó a `arcade.submit`. */
export type SentRun = { player: string; rules: string; day: number; moves: string; count: number };

/**
 * La partida que viaja en una transacción, o null si no llama a `arcade.submit`.
 * Con wallet la llamada es directa. Con passkey va adentro de `execute`, de la
 * cuenta del jugador, y puede venir en un sobre que paga otra cuenta.
 */
export function runInTransaction(envelope: string, arcade: string): SentRun | null {
  const parsed = TransactionBuilder.fromXdr(envelope, stellar.networkPassphrase);
  const tx = parsed instanceof FeeBumpTransaction ? parsed.innerTransaction : parsed;
  for (const operation of tx.operations) {
    if (operation.type !== "invokeHostFunction" || operation.func.type !== "hostFunctionTypeInvokeContract") continue;
    const { contractAddress, functionName, args } = operation.func.invokeContract;
    let target = Address.fromScAddress(contractAddress).toString();
    let name = functionName.toString();
    let values: unknown[] = args.map((arg) => scValToNative(arg));
    if (name === "execute" && values.length === 3 && Array.isArray(values[2])) {
      target = String(values[0]);
      name = String(values[1]);
      values = values[2];
    }
    if (target !== arcade || name !== "submit" || values.length !== 5) continue;
    const [player, rules, day, moves, count] = values;
    if (!(moves instanceof Uint8Array)) continue;
    return { player: String(player), rules: String(rules), day: Number(day), moves: movesToText(moves), count: Number(count) };
  }
  return null;
}

export type Check = {
  /** `match`: el contrato guardó esta partida con el mismo puntaje. */
  outcome:
    | "match"
    /** El contrato guarda una mejor del mismo jugador y día: ésta es legal, pero su puntaje ya no está escrito. */
    | "improved"
    | "mismatch"
    | "illegal"
    /** Pasaron los 30 días: la semilla o la partida ya no están en la red. */
    | "expired";
  local: LocalReplay | null;
  /** El puntaje que tiene el contrato para ese jugador y ese día. */
  stored: number | null;
};

/** Vuelve a jugar la partida acá y la compara con el contrato. */
export async function checkRun(arcade: Pick<Arcade, "boardSeed" | "run">, sent: SentRun): Promise<Check> {
  const [seed, best] = await Promise.all([arcade.boardSeed(sent.rules, sent.day, sent.player), arcade.run(sent.rules, sent.day, sent.player)]);
  if (!seed) return { outcome: "expired", local: null, stored: best?.score ?? null };
  const local = replayRun(seed, sent.moves, sent.count);
  const stored = best?.score ?? null;
  if (!local) return { outcome: "illegal", local, stored };
  if (!best) return { outcome: "expired", local, stored };
  if (best.moves === sent.moves && best.count === sent.count) return { outcome: best.score === local.score ? "match" : "mismatch", local, stored };
  return { outcome: best.score >= local.score ? "improved" : "mismatch", local, stored };
}
