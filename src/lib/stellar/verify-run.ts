import { Address, FeeBumpTransaction, TransactionBuilder, scValToNative } from "@stellar/stellar-sdk";
import { movesFromText, movesToText, replayRun, type LocalReplay } from "@/lib/daily/moves";
import { isAddress } from "@/lib/rankings/model";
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
 *
 * El sobre lo contesta un servidor y su contenido lo escribió cualquiera: tiene
 * que ser el de `hash`, y sólo salen de acá valores con la forma esperada.
 */
export function runInTransaction(envelope: string, hash: string, arcade: string): SentRun | null {
  const parsed = TransactionBuilder.fromXdr(envelope, stellar.networkPassphrase);
  const tx = parsed instanceof FeeBumpTransaction ? parsed.innerTransaction : parsed;
  if (![parsed, tx].some((candidate) => Buffer.from(candidate.hash()).toString("hex") === hash)) throw new Error("the server answered with a different transaction");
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
    if (!isAddress(player) || !isAddress(rules) || !Number.isInteger(day) || !Number.isInteger(count) || !(moves instanceof Uint8Array)) continue;
    return { player, rules, day: day as number, moves: movesToText(moves), count: count as number };
  }
  return null;
}

export type Check = {
  /** `match`: el contrato guardó esta partida con el mismo puntaje. */
  outcome:
    | "match"
    /** El contrato la verificó con este puntaje y después guardó una mejor del mismo jugador y día. */
    | "improved"
    /** Es legal, pero no se pudo comprobar que el contrato la haya recibido. */
    | "unconfirmed"
    | "mismatch"
    | "illegal"
    /** Pasaron los 30 días: la semilla o la partida ya no están en la red. */
    | "expired";
  local: LocalReplay | null;
  /** El puntaje que tiene el contrato para ese jugador y ese día. */
  stored: number | null;
};

/**
 * Vuelve a jugar la partida acá y la compara con el contrato. `published` es el
 * puntaje del evento que publicó el contrato en esa transacción, o null si la
 * red ya no lo tiene. Hace falta sólo cuando el contrato guarda otra partida:
 * que una transacción diga `submit` no alcanza para creer que llegó.
 */
export async function checkRun(arcade: Pick<Arcade, "boardSeed" | "run">, gameId: string, sent: SentRun, published: number | null): Promise<Check> {
  const [seed, best] = await Promise.all([arcade.boardSeed(sent.rules, sent.day, sent.player), arcade.run(sent.rules, sent.day, sent.player)]);
  if (!seed) return { outcome: "expired", local: null, stored: best?.score ?? null };
  const local = replayRun(gameId, seed, sent.moves, sent.count);
  const stored = best?.score ?? null;
  if (!local) return { outcome: "illegal", local, stored };
  if (!best) return { outcome: "expired", local, stored };
  if (best.moves === sent.moves && best.count === sent.count) return { outcome: best.score === local.score ? "match" : "mismatch", local, stored };
  if (best.score < local.score) return { outcome: published === null ? "unconfirmed" : "mismatch", local, stored };
  return { outcome: published === null ? "unconfirmed" : published === local.score ? "improved" : "mismatch", local, stored };
}

const DIRECTIONS = ["up", "right", "down", "left"] as const;

/**
 * La misma partida con la jugada del medio cambiada, para comprobar que el
 * contrato no acepta una partida retocada (`pnpm verify:run <hash> --tamper`).
 */
export function tamperRun(gameId: string, sent: SentRun): { moves: string; move: number; from: string; to: string } {
  const packed = movesFromText(sent.moves);
  const index = Math.floor(sent.count / 2);
  if (gameId === "apagon") {
    const from = packed[index];
    // La ventana de al lado: el edificio ya no queda a oscuras.
    packed[index] = from % 5 === 4 ? from - 1 : from + 1;
    return { moves: movesToText(packed), move: index + 1, from: `window ${from}`, to: `window ${packed[index]}` };
  }
  const shift = (index % 4) * 2;
  const from = (packed[index >> 2] >> shift) & 3;
  // Dar vuelta el segundo bit cambia arriba por abajo y derecha por izquierda.
  packed[index >> 2] ^= 2 << shift;
  return { moves: movesToText(packed), move: index + 1, from: DIRECTIONS[from], to: DIRECTIONS[from ^ 2] };
}
