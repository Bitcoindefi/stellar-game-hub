import { Account, Address, Contract, TransactionBuilder, nativeToScVal, rpc, scValToNative, xdr } from "@stellar/stellar-sdk";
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
import { assertOnlyThisCall } from "./arcade-auth";
import { stellar } from "./config";
import { HubError } from "./errors";
import { FEE, assembled, broadcast, distrustRelay, payAndSend, type Payload } from "./payer";

/**
 * El cliente de verdad: habla con el RPC de Stellar. Se carga a demanda desde
 * `getArcade()`, porque trae el SDK.
 */

/** Origen de las simulaciones: una cuenta que no existe. Leer no necesita ninguna. */
const NOBODY = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF";
/** Cuánto vale la firma de una passkey, en ledgers de unos 5 segundos: unos 8 minutos. */
const SIGNATURE_LEDGERS = 100;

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

const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
const address = (value: string) => new Address(value).toScVal();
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

export type Signing = {
  /** Firma `execute` con la passkey y devuelve la llamada firmada. */
  passkey: typeof import("./passkey").authorizeWithPasskey;
  relay: typeof import("./passkey").relayWithKit;
  /** Firma la transacción con la wallet del jugador. */
  wallet(kind: Signer["kind"], tx: string, account: string): Promise<string>;
};

/** Las firmas del hub. Cada librería se carga cuando hace falta. */
const hubSigning: Signing = {
  passkey: async (...args) => (await import("./passkey")).authorizeWithPasskey(...args),
  relay: async (payload) => (await import("./passkey")).relayWithKit(payload),
  wallet: async (kind, tx, account) =>
    kind === "cosmos"
      ? (await import("./cosmos-wallet")).signWithCosmos(tx, account)
      : (await import("./wallet-kit")).signWithWalletKit(tx, account),
};

/** Traduce lo que tiró una wallet, el kit o la red a un código que el jugador entienda. */
export function asArcadeError(e: unknown): ArcadeError {
  if (e instanceof ArcadeError) return e;
  if (e instanceof HubError) return new ArcadeError("session", e.code);
  const message = e instanceof Error ? `${e.name} ${e.message}` : typeof e === "object" ? JSON.stringify(e) : String(e);
  if (/not ?allowed|cancel|abort|reject|denied|declin|closed the/i.test(message)) return new ArcadeError("cancelled", message);
  if (/set the wallet first|not connected|no wallet/i.test(message)) return new ArcadeError("session", message);
  if (/failed to fetch|network ?error|load failed|timed? ?out|ECONN|status code 5\d\d/i.test(message)) return new ArcadeError("network", message);
  if (/429|too many/i.test(message)) return new ArcadeError("busy", message);
  return new ArcadeError("failed", message);
}

export function chainArcade(
  addresses: { arcade: string; rules: Record<string, string> },
  { server = new rpc.Server(stellar.rpcUrl), signing = hubSigning }: { server?: rpc.Server; signing?: Signing } = {},
): Arcade {
  const { arcade } = addresses;

  const invoke = (source: Account, contract: string, fn: string, args: xdr.ScVal[]) =>
    new TransactionBuilder(source, { fee: FEE, networkPassphrase: stellar.networkPassphrase })
      .addOperation(new Contract(contract).call(fn, ...args))
      .setTimeout(300)
      .build();

  async function simulate(tx: ReturnType<typeof invoke>) {
    const result = await server.simulateTransaction(tx);
    if (!rpc.Api.isSimulationSuccess(result)) throw simulationError(result.error);
    if (!result.result) throw new ArcadeError("failed", "simulación sin resultado");
    return { ...result, result: result.result };
  }

  const read = async (fn: string, ...args: xdr.ScVal[]): Promise<unknown> => {
    try {
      const { result } = await simulate(invoke(new Account(NOBODY, "0"), arcade, fn, args));
      return scValToNative(result.retval);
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

  /**
   * Lo que calcula el contrato para esta partida, sin firmar. Va directo a
   * `submit`, así un error llega con su número: por `execute` la red lo tapa.
   */
  async function dryRun(source: Account, player: string, submission: Submission) {
    const tx = invoke(source, arcade, "submit", submitArgs(player, submission));
    const simulation = await simulate(tx);
    const expected = parseVerified(scValToNative(simulation.result.retval));
    if (expected.score !== submission.score) {
      throw new ArcadeError("score_mismatch", `hub ${submission.score}, contrato ${expected.score}`);
    }
    return { tx, simulation, expected };
  }

  const existingAccount = (id: string) =>
    server.getAccount(id).catch((e) => {
      if (/not found/i.test(String(e))) throw new ArcadeError("no_account");
      throw e;
    });

  async function signAndBroadcast(signer: Signer, ready: ReturnType<typeof invoke>): Promise<string> {
    const signedXdr = await signing.wallet(signer.kind, ready.toXdr(), signer.address);
    const signed = TransactionBuilder.fromXdr(signedXdr, stellar.networkPassphrase);
    // La wallet firma, no edita: si volvió otra transacción, no sale.
    if (hex(signed.hash()) !== hex(ready.hash())) throw new ArcadeError("wallet_changed");
    return broadcast(server, signed);
  }

  async function prepareWallet(signer: Signer, submission: Submission): Promise<Prepared> {
    const source = await existingAccount(signer.address);
    const { tx, simulation, expected } = await dryRun(source, signer.address, submission);
    assertOnlyThisCall(simulation.result.auth, signer.address, call(arcade, "submit", submitArgs(signer.address, submission)), "transaction");
    const ready = assembled(tx, simulation);
    return {
      expected,
      async send(onStage) {
        onStage({ stage: "signing" });
        const hash = await signAndBroadcast(signer, ready);
        onStage({ stage: "replaying", hash });
        return receipt(signer.address, submission, hash, expected);
      },
    };
  }

  async function preparePasskey(signer: Signer, submission: Submission): Promise<Prepared> {
    const nobody = () => new Account(NOBODY, "0");
    const account = signer.address;
    const args = [address(arcade), nativeToScVal("submit", { type: "symbol" }), xdr.ScVal.scvVec(submitArgs(account, submission))];
    const tx = invoke(nobody(), account, "execute", args);
    const [{ expected }, simulation] = await Promise.all([dryRun(nobody(), account, submission), simulate(tx)]);
    const wanted = call(account, "execute", args);
    assertOnlyThisCall(simulation.result.auth, account, wanted, "entry");
    const ready = assembled(tx, simulation);

    return {
      expected,
      async send(onStage) {
        onStage({ stage: "signing" });
        const { sequence } = await server.getLatestLedger();
        const payload = await signing.passkey(
          account,
          {
            tx: ready.toXdr(),
            simulationResult: {
              auth: simulation.result.auth.map((entry) => entry.toXdr("base64")),
              retval: simulation.result.retval.toXdr("base64"),
            },
            simulationTransactionData: simulation.transactionData.build().toXdr("base64"),
          },
          sequence + SIGNATURE_LEDGERS,
        );
        assertSignedPayload(payload, account, wanted);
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
          const tx = invoke(await existingAccount(payer.address), arcade, "open_day", []);
          const simulation = await simulate(tx);
          // Abrir el día no autoriza nada: si pide algo, no es lo que se quiso hacer.
          if (simulation.result.auth.length > 0) throw new ArcadeError("auth_unexpected", "open_day pide una autorización");
          hash = await signAndBroadcast(payer, assembled(tx, simulation));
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

/** Lo que volvió del kit tiene que ser lo mismo que se mandó a firmar, ahora con la firma. */
function assertSignedPayload(payload: Payload, account: string, wanted: xdr.InvokeContractArgs) {
  const func = xdr.HostFunction.fromXdr(payload.func, "base64");
  if (func.type !== "hostFunctionTypeInvokeContract" || func.invokeContract.toXdr("base64") !== wanted.toXdr("base64")) {
    throw new ArcadeError("auth_unexpected", "la llamada firmada es otra");
  }
  assertOnlyThisCall(
    payload.auth.map((entry) => xdr.SorobanAuthorizationEntry.fromXdr(entry, "base64")),
    account,
    wanted,
    "entry",
  );
}
