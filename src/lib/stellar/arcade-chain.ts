import { Address, nativeToScVal, rpc, scValToNative, xdr } from "@stellar/stellar-sdk";
import { movesFromText, movesToText } from "@/lib/daily/moves";
import {
  ArcadeError,
  type Arcade,
  type ArcadeErrorCode,
  type Prepared,
  type Profile,
  type Receipt,
  type Row,
  type Run,
  type Signer,
  type Submission,
  type Verified,
} from "./arcade";
import { stellar } from "./config";
import { assembled, distrustRelay, payAndSend } from "./payer";
import { addressVal as address, asArcadeError, hex, hubSigning, nobody, signedCalls, type Signing } from "./signed-call";

export { asArcadeError, type Signing };

/**
 * El cliente de verdad: habla con el RPC de Stellar. Se carga a demanda desde
 * `getArcade()`, porque trae el SDK.
 */

/** Los errores del contrato `arcade`, por su número (contracts/arcade/src/lib.rs). */
const CONTRACT_ERRORS: Record<number, ArcadeErrorCode> = {
  1: "day_not_open",
  2: "day_closed",
  3: "day_closed",
  4: "illegal",
  5: "illegal",
  6: "failed",
};

/** El error que ve el jugador, a partir del texto de una simulación fallida. */
export function simulationError(message: string): ArcadeError {
  const code = /Error\(Contract, #(\d+)\)/.exec(message)?.[1];
  return new ArcadeError((code && CONTRACT_ERRORS[Number(code)]) || "failed", message.slice(0, 400));
}

type Fields = Record<string, unknown>;
const fields = (value: unknown): Fields => (value && typeof value === "object" ? (value as Fields) : {});
/** Un u32 o u64 del contrato como número. Los puntajes de 2048 entran de sobra. */
const num = (value: unknown) => Number(value ?? 0);

export const parseRow = (value: unknown): Row => {
  const v = fields(value);
  return { player: String(v.player), score: num(v.score), count: num(v.count) };
};
export const parseRun = (value: unknown): Run | null => {
  if (!value) return null;
  const v = fields(value);
  return { score: num(v.score), count: num(v.count), moves: movesToText(v.moves as Uint8Array), over: Boolean(v.over) };
};
export const parseProfile = (value: unknown): Profile | null => {
  if (!value) return null;
  const v = fields(value);
  return { best: num(v.best), runs: num(v.runs), streak: num(v.streak), lastDay: num(v.last_day), badges: num(v.badges) };
};
export const parseVerified = (value: unknown): Verified => {
  const v = fields(value);
  return { score: num(v.score), bestToday: Boolean(v.best_today), streak: num(v.streak), newBadges: num(v.new_badges) };
};

const u32 = (value: number) => nativeToScVal(value, { type: "u32" });

/** Los argumentos de `submit`, en el orden del contrato. */
export function submitArgs(player: string, { rules, day, moves, count }: Submission): xdr.ScVal[] {
  return [address(player), address(rules), u32(day), nativeToScVal(movesFromText(moves), { type: "bytes" }), u32(count)];
}

const call = (contract: string, functionName: string, args: xdr.ScVal[]) =>
  new xdr.InvokeContractArgs({ contractAddress: new Address(contract).toScAddress(), functionName, args });

/** El puntaje del evento `verified` que publicó el contrato para esta partida, o null si no está. */
export function scoreFromEvents(events: readonly xdr.ContractEvent[], arcade: string, player: string, { rules, day }: Submission): number | null {
  for (const event of events) {
    if (!event.contractId || Address.contract(event.contractId.toBytes()).toString() !== arcade) continue;
    const { topics, data } = event.body.value;
    const [name, eventRules, eventPlayer] = topics.map((topic) => String(scValToNative(topic)));
    if (name !== "verified" || eventRules !== rules || eventPlayer !== player) continue;
    const value = fields(scValToNative(data));
    if (num(value.day) === day) return num(value.score);
  }
  return null;
}

export function chainArcade(
  addresses: { arcade: string; rules: Record<string, string> },
  { server = new rpc.Server(stellar.rpcUrl), signing = hubSigning }: { server?: rpc.Server; signing?: Signing } = {},
): Arcade {
  const { arcade } = addresses;

  const calls = signedCalls(server, signing, simulationError);

  const read = async (fn: string, ...args: xdr.ScVal[]): Promise<unknown> => {
    try {
      return await calls.read(arcade, fn, args);
    } catch (e) {
      throw asArcadeError(e);
    }
  };

  const day = async () => num(await read("day"));
  const run = async (rules: string, onDay: number, player: string) => parseRun(await read("run", address(rules), u32(onDay), address(player)));
  const profile = async (rules: string, player: string) => parseProfile(await read("profile", address(rules), address(player)));

  /** Espera la confirmación y arma el resultado con lo que dejó escrito el contrato. */
  async function receipt(player: string, submission: Submission, hash: string, expected: Verified | null, attempts = 40): Promise<Receipt> {
    // Cada segundo y medio, hasta un minuto: un ledger de testnet tarda unos cinco.
    const tx = await server.pollTransaction(hash, { attempts, sleepStrategy: () => 1500 }).catch((e) => {
      throw new ArcadeError("network", String(e), hash);
    });
    if (tx.status === rpc.Api.GetTransactionStatus.NOT_FOUND) throw new ArcadeError("unconfirmed", undefined, hash);
    if (tx.status === rpc.Api.GetTransactionStatus.FAILED) throw new ArcadeError("failed", tx.resultXdr.toXdr("base64"), hash);
    const score = scoreFromEvents(tx.events.contractEventsXdr.flat(), arcade, player, submission);
    if (score === null) throw new ArcadeError("failed", "la transacción no verificó esta partida", hash);
    const [best, now] = await Promise.all([
      run(submission.rules, submission.day, player).catch(() => null),
      profile(submission.rules, player).catch(() => null),
    ]);
    return {
      score,
      bestToday: best ? best.moves === submission.moves : (expected?.bestToday ?? false),
      streak: now?.streak ?? expected?.streak ?? 0,
      newBadges: expected?.newBadges ?? 0,
      hash,
    };
  }

  /** Si la partida ya está en el contrato aunque no se sepa con qué transacción. */
  async function alreadyThere(player: string, submission: Submission): Promise<Receipt | null> {
    const best = await run(submission.rules, submission.day, player);
    if (!best || best.moves !== submission.moves || best.count !== submission.count) return null;
    const now = await profile(submission.rules, player).catch(() => null);
    return { score: best.score, bestToday: true, streak: now?.streak ?? 0, newBadges: 0, hash: null };
  }

  /** Lo que calculó el contrato al simular, que tiene que ser lo mismo que calculó el hub. */
  function agreed(retval: xdr.ScVal, submission: Submission): Verified {
    const expected = parseVerified(scValToNative(retval));
    if (expected.score !== submission.score) {
      throw new ArcadeError("score_mismatch", `hub ${submission.score}, contrato ${expected.score}`);
    }
    return expected;
  }

  async function prepareWallet(signer: Signer, submission: Submission): Promise<Prepared> {
    const call = await calls.byWallet(signer, arcade, "submit", submitArgs(signer.address, submission));
    const expected = agreed(call.retval, submission);
    return {
      expected,
      async send(onStage) {
        onStage({ stage: "signing" });
        const hash = await call.sign();
        onStage({ stage: "replaying", hash });
        return receipt(signer.address, submission, hash, expected);
      },
    };
  }

  async function preparePasskey(signer: Signer, submission: Submission): Promise<Prepared> {
    const account = signer.address;
    const args = submitArgs(account, submission);
    const [expected, call] = await Promise.all([
      // Va directo a `submit`, así un error llega con su número: por `execute` la red lo tapa.
      calls.simulate(calls.invoke(nobody(), arcade, "submit", args)).then(({ result }) => agreed(result.retval, submission)),
      calls.byPasskey(account, arcade, "submit", args),
    ]);

    return {
      expected,
      async send(onStage) {
        onStage({ stage: "signing" });
        const payload = await call.sign();
        onStage({ stage: "replaying" });
        try {
          const hash = await payAndSend(server, payload, signing.relay);
          onStage({ stage: "replaying", hash });
          return await receipt(account, submission, hash, expected);
        } catch (e) {
          // El relayer pudo haberla mandado sin llegar a contestar, o dar el hash de algo que nunca salió.
          if (e instanceof ArcadeError && e.code === "unconfirmed") distrustRelay();
          const there = await alreadyThere(account, submission).catch(() => null);
          if (there) return there;
          throw e;
        }
      },
    };
  }

  return {
    id: arcade,
    rulesOf: (gameId) => addresses.rules[gameId] ?? null,
    day,
    async boardSeed(rules, onDay, player) {
      const seed = await read("board_seed", address(rules), u32(onDay), address(player));
      return seed ? hex(seed as Uint8Array) : null;
    },
    async openDay(payer) {
      try {
        let hash: string;
        if (payer) {
          const tx = calls.invoke(await calls.existingAccount(payer.address), arcade, "open_day", []);
          const simulation = await calls.simulate(tx);
          // Abrir el día no autoriza nada: si pide algo, no es lo que se quiso hacer.
          if (simulation.result.auth.length > 0) throw new ArcadeError("auth_unexpected", "open_day pide una autorización");
          hash = await calls.signAndBroadcast(payer, assembled(tx, simulation));
        } else {
          // Sin relayer: el público rechaza todo pedido sin autorizaciones.
          const func = xdr.HostFunction.hostFunctionTypeInvokeContract(call(arcade, "open_day", [])).toXdr("base64");
          hash = await payAndSend(server, { func, auth: [] }, null);
        }
        const tx = await server.pollTransaction(hash, { attempts: 40, sleepStrategy: () => 1500 });
        if (tx.status !== rpc.Api.GetTransactionStatus.SUCCESS) throw new ArcadeError("failed", tx.status, hash);
      } catch (e) {
        throw asArcadeError(e);
      }
    },
    async top(rules, onDay) {
      const rows = await read("top", address(rules), u32(onDay));
      return Array.isArray(rows) ? rows.map(parseRow) : [];
    },
    run,
    profile,
    async prepare(signer, submission) {
      try {
        const prepared = await (signer.kind === "passkey" ? preparePasskey(signer, submission) : prepareWallet(signer, submission));
        return {
          ...prepared,
          send(onStage) {
            let signed = false;
            let hash: string | null = null;
            return prepared
              .send((stage) => {
                if (stage.stage === "replaying") {
                  signed = true;
                  hash = stage.hash ?? hash;
                }
                onStage(stage);
              })
              .catch((e) => {
                const error = asArcadeError(e);
                // Ya firmada, un corte no es "cancelaste": o salió y no se sabe qué pasó, o no salió.
                if (signed && (error.code === "cancelled" || (error.code === "network" && hash))) {
                  throw new ArcadeError(hash ? "unconfirmed" : "failed", error.message, hash);
                }
                throw error;
              });
          },
        };
      } catch (e) {
        throw asArcadeError(e);
      }
    },
    async settle(player, submission, { hash, wait }) {
      // Sin hash no hay transacción que buscar: decide lo que guarda el contrato.
      let inNetwork: "no" | "unknown" = "no";
      if (hash) {
        try {
          return { state: "verified", receipt: await receipt(player, submission, hash, null, wait ? 40 : 1) };
        } catch (e) {
          const { code } = asArcadeError(e);
          if (code === "failed") return { state: "rejected" };
          if (code !== "unconfirmed") inNetwork = "unknown";
        }
      }
      try {
        const there = await alreadyThere(player, submission);
        if (there) return { state: "verified", receipt: there };
      } catch {
        return { state: "unknown" };
      }
      return { state: inNetwork === "no" ? "missing" : "unknown" };
    },
  };
}
