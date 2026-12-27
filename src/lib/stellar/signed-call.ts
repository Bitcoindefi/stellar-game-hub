import { Account, Address, Contract, TransactionBuilder, nativeToScVal, rpc, scValToNative, xdr } from "@stellar/stellar-sdk";
import { ArcadeError, type Signer } from "./arcade";
import { assertOnlyThisCall } from "./arcade-auth";
import { stellar } from "./config";
import { HubError } from "./errors";
import { FEE, assembled, broadcast, type Payload } from "./payer";

/**
 * El camino de una llamada firmada: simular, comparar byte a byte lo que se va a
 * firmar con lo que se quiso hacer, pedir una sola firma y mandarla. Lo usan el
 * Desafío diario (arcade-chain.ts) y los juegos de la comunidad
 * (studio-chain.ts).
 */

/** Origen de las simulaciones: una cuenta que no existe. Leer no necesita ninguna. */
const NOBODY = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF";
export const nobody = () => new Account(NOBODY, "0");
/** Cuánto vale la firma de una passkey, en ledgers de unos 5 segundos: unos 8 minutos. */
const SIGNATURE_LEDGERS = 100;

export const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
export const addressVal = (value: string) => new Address(value).toScVal();

export type Signing = {
  /** Firma `execute` con la passkey y devuelve la llamada firmada. */
  passkey: typeof import("./passkey").authorizeWithPasskey;
  relay: typeof import("./passkey").relayWithKit;
  /** Firma la transacción con la wallet del jugador. */
  wallet(kind: Signer["kind"], tx: string, account: string): Promise<string>;
};

/** Las firmas del hub. Cada librería se carga cuando hace falta. */
export const hubSigning: Signing = {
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

const callTo = (contract: string, functionName: string, args: xdr.ScVal[]) =>
  new xdr.InvokeContractArgs({ contractAddress: new Address(contract).toScAddress(), functionName, args });

/** Una llamada simulada y revisada. `retval` es lo que contestó el contrato al simular. */
export type ReadyCall<Signed> = { retval: xdr.ScVal; sign(): Promise<Signed> };

/** `explain` traduce el texto de una simulación fallida al error del contrato. */
export function signedCalls(server: rpc.Server, signing: Signing, explain: (message: string) => Error) {
  const invoke = (source: Account, contract: string, fn: string, args: xdr.ScVal[]) =>
    new TransactionBuilder(source, { fee: FEE, networkPassphrase: stellar.networkPassphrase })
      .addOperation(new Contract(contract).call(fn, ...args))
      .setTimeout(300)
      .build();

  async function simulate(tx: ReturnType<typeof invoke>) {
    const result = await server.simulateTransaction(tx);
    if (!rpc.Api.isSimulationSuccess(result)) throw explain(result.error);
    if (!result.result) throw new ArcadeError("failed", "simulación sin resultado");
    return { ...result, result: result.result };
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

  return {
    invoke,
    simulate,
    existingAccount,
    signAndBroadcast,

    /** Lee del contrato, sin firmar nada. */
    async read(contract: string, fn: string, args: xdr.ScVal[]): Promise<unknown> {
      const { result } = await simulate(invoke(nobody(), contract, fn, args));
      return scValToNative(result.retval);
    },

    /** Con wallet (G...): firma la transacción y paga ella. Firmar es mandarla: devuelve su hash. */
    async byWallet(signer: Signer, contract: string, fn: string, args: xdr.ScVal[]): Promise<ReadyCall<string>> {
      const tx = invoke(await existingAccount(signer.address), contract, fn, args);
      const simulation = await simulate(tx);
      assertOnlyThisCall(simulation.result.auth, signer.address, callTo(contract, fn, args), "transaction");
      const ready = assembled(tx, simulation);
      return { retval: simulation.result.retval, sign: () => signAndBroadcast(signer, ready) };
    },

    /**
     * Con passkey (C...): firma `execute` de su propia cuenta, que hace la
     * llamada. Devuelve la llamada firmada, para que otro pague la comisión.
     */
    async byPasskey(account: string, contract: string, fn: string, args: xdr.ScVal[]): Promise<ReadyCall<Payload>> {
      const executeArgs = [addressVal(contract), nativeToScVal(fn, { type: "symbol" }), xdr.ScVal.scvVec(args)];
      const tx = invoke(nobody(), account, "execute", executeArgs);
      const simulation = await simulate(tx);
      const wanted = callTo(account, "execute", executeArgs);
      assertOnlyThisCall(simulation.result.auth, account, wanted, "entry");
      const ready = assembled(tx, simulation);
      return {
        retval: simulation.result.retval,
        async sign() {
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
          return payload;
        },
      };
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
