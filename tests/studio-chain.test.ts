import { Account, Address, Keypair, SorobanDataBuilder, StrKey, TransactionBuilder, nativeToScVal, rpc, xdr } from "@stellar/stellar-sdk";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getDictionary } from "@/lib/i18n";
import { ARCADE_ERRORS, ArcadeError } from "@/lib/stellar/arcade";
import { stellar } from "@/lib/stellar/config";
import { forgetPayer } from "@/lib/stellar/payer";
import type { Signing } from "@/lib/stellar/signed-call";
import { readStudioAddress, type StudioAction } from "@/lib/stellar/studio";
import { chainStudio, publishedIn, studioArgs, studioSimulationError, wasSignedIn } from "@/lib/stellar/studio-chain";
import { StudioError } from "@/lib/studio/registry";

const contract = (n: number) => StrKey.encodeContract(Buffer.alloc(32, n));
const STUDIO = contract(1);
const ACCOUNT = contract(3);
const OTHER = contract(4);
const wallet = Keypair.random();
const WALLET = wallet.publicKey();
const HASH = "ab".repeat(32);
const BUILD = "11".repeat(32);
const META = "22".repeat(32);
const publish: StudioAction = { fn: "publish", slug: "mi-juego", build: BUILD, meta: META };

const sym = (value: string) => nativeToScVal(value, { type: "symbol" });
const str = (value: string) => nativeToScVal(value, { type: "string" });
const u32 = (n: number) => nativeToScVal(n, { type: "u32" });
const bytes = (hex: string) => xdr.ScVal.scvBytes(Buffer.from(hex, "hex"));
const struct = (value: Record<string, xdr.ScVal>) =>
  xdr.ScVal.scvMap(Object.keys(value).sort().map((key) => new xdr.ScMapEntry({ key: sym(key), val: value[key] })));
const release = (author: string, version = 2) =>
  struct({ slug: str("mi-juego"), author: new Address(author).toScVal(), build: bytes(BUILD), meta: bytes(META), version: u32(version), ledger: u32(77), retired: xdr.ScVal.scvBool(false) });

const invocation = (call: xdr.InvokeContractArgs, subInvocations: xdr.SorobanAuthorizedInvocation[] = []) =>
  new xdr.SorobanAuthorizedInvocation({ function: xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(call), subInvocations });
const bySource = (root: xdr.SorobanAuthorizedInvocation) =>
  new xdr.SorobanAuthorizationEntry({ credentials: xdr.SorobanCredentials.sorobanCredentialsSourceAccount(), rootInvocation: root });
const byAccount = (account: string, root: xdr.SorobanAuthorizedInvocation) =>
  new xdr.SorobanAuthorizationEntry({
    credentials: xdr.SorobanCredentials.sorobanCredentialsAddressV2(
      new xdr.SorobanAddressCredentials({ address: new Address(account).toScAddress(), nonce: BigInt(7), signatureExpirationLedger: 0, signature: xdr.ScVal.scvVoid() }),
    ),
    rootInvocation: root,
  });

function published(author: string, over: { from?: string; slug?: string; build?: string; version?: number } = {}) {
  return new xdr.ContractEvent({
    ext: xdr.ExtensionPoint.fromXdr("AAAAAA==", "base64"),
    contractId: new Address(over.from ?? STUDIO).toScAddress().value as xdr.ContractId,
    type: xdr.ContractEventType.contract,
    body: xdr.ContractEventBody.v0(
      new xdr.ContractEventV0({
        topics: [sym("published"), new Address(author).toScVal(), str(over.slug ?? "mi-juego")],
        data: struct({ build: bytes(over.build ?? BUILD), meta: bytes(META), version: u32(over.version ?? 2) }),
      }),
    ),
  });
}

/** Un RPC de mentira que contesta como la red. */
function network({ error, extra, pages = 1 }: { error?: string; extra?: xdr.SorobanAuthorizationEntry; pages?: number } = {}) {
  const calls: xdr.InvokeContractArgs[] = [];
  const spies = {
    getAccount: vi.fn(async (id: string) => new Account(id, "5")),
    getLatestLedger: vi.fn(async () => ({ sequence: 1000 })),
    simulateTransaction: vi.fn(async (tx: { operations: { func: xdr.HostFunction }[] }) => {
      const { func } = tx.operations[0];
      if (func.type !== "hostFunctionTypeInvokeContract") throw new Error("función");
      const call = func.invokeContract;
      const name = call.functionName.toString();
      calls.push(call);
      if (error && (name === "publish" || name === "retire")) return { _parsed: true, id: "1", latestLedger: 1, events: [], error };
      const page = calls.filter((c) => c.functionName.toString() === "releases_of").length;
      const reply: Record<string, xdr.ScVal> = {
        release: release(WALLET),
        releases_of: xdr.ScVal.scvVec(Array.from({ length: page < pages ? 20 : 3 }, (_, n) => release(WALLET, n + 1))),
      };
      const needed = name === "execute" ? [byAccount(ACCOUNT, invocation(call))] : name === "publish" || name === "retire" ? [bySource(invocation(call))] : [];
      return {
        _parsed: true, id: "1", latestLedger: 1, events: [], minResourceFee: "5000", transactionData: new SorobanDataBuilder(),
        result: { auth: extra ? [...needed, extra] : needed, retval: reply[name] ?? xdr.ScVal.scvVoid() },
      };
    }),
    sendTransaction: vi.fn(async (_tx: unknown) => ({ status: "PENDING", hash: HASH })),
    pollTransaction: vi.fn(async () => ({ status: rpc.Api.GetTransactionStatus.SUCCESS })),
    getTransaction: vi.fn(async () => ({ status: rpc.Api.GetTransactionStatus.SUCCESS, events: { contractEventsXdr: [[published(WALLET)]] } })),
  };
  return { server: spies as unknown as rpc.Server, spies, calls };
}

const signing = (over: Partial<Signing> = {}): Signing => ({
  passkey: vi.fn(async (_account, call) => {
    const tx = TransactionBuilder.fromXdr(call.tx, stellar.networkPassphrase) as unknown as { operations: { func: xdr.HostFunction }[] };
    return { func: tx.operations[0].func.toXdr("base64"), auth: call.simulationResult.auth };
  }),
  relay: vi.fn(async () => ({ state: "sent" as const, hash: HASH })),
  wallet: vi.fn(async (_kind, tx) => {
    const parsed = TransactionBuilder.fromXdr(tx, stellar.networkPassphrase);
    parsed.sign(wallet);
    return parsed.toXdr();
  }),
  ...over,
});
const codeOf = async (work: Promise<unknown>) => {
  try {
    await work;
  } catch (e) {
    return (e as ArcadeError | StudioError).code;
  }
  return "sin error";
};

beforeEach(() => {
  forgetPayer();
  vi.spyOn(console, "info").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe("el contrato studio", () => {
  it("sin dirección, o con una mal escrita, está apagado", () => {
    for (const raw of [{}, { network: "testnet", studio: null }, { network: "testnet", studio: "CORTA" }, { network: "mainnet", studio: STUDIO }]) expect(readStudioAddress(raw)).toBeNull();
    expect(readStudioAddress({ network: "testnet", studio: STUDIO })).toBe(STUDIO);
  });

  it("lee lo firmado, sin firmar ni mandar nada", async () => {
    const net = network({ pages: 3 });
    const sign = signing();
    const studio = chainStudio(STUDIO, { server: net.server, signing: sign });
    expect(await studio.release("mi-juego")).toEqual({ slug: "mi-juego", author: WALLET, build: BUILD, meta: META, version: 2, ledger: 77, retired: false });
    expect(await studio.releasesOf(WALLET), "junta las páginas").toHaveLength(43);
    expect(net.spies.sendTransaction).not.toHaveBeenCalled();
    expect(sign.wallet).not.toHaveBeenCalled();
  });

  it("un nombre sin usar no es de nadie", async () => {
    const net = network();
    net.spies.simulateTransaction.mockResolvedValue({ _parsed: true, id: "1", latestLedger: 1, events: [], minResourceFee: "1", transactionData: new SorobanDataBuilder(), result: { auth: [], retval: xdr.ScVal.scvVoid() } } as never);
    expect(await chainStudio(STUDIO, { server: net.server, signing: signing() }).release("libre")).toBeNull();
  });
});

describe("firmar", () => {
  it("con wallet: una firma, para publish con esas huellas", async () => {
    const net = network();
    const sign = signing();
    const prepared = await chainStudio(STUDIO, { server: net.server, signing: sign }).prepare({ kind: "wallet", address: WALLET }, publish);
    expect(sign.wallet, "preparar no pide la firma").not.toHaveBeenCalled();
    const onSigned = vi.fn();
    expect(await prepared.send(onSigned)).toEqual({ hash: HASH });
    expect(sign.wallet).toHaveBeenCalledTimes(1);
    expect(onSigned).toHaveBeenCalledTimes(1);
    const call = net.calls.find((c) => c.functionName.toString() === "publish")!;
    expect(call.args.map((a) => a.toXdr("base64"))).toEqual(studioArgs(WALLET, publish).map((a) => a.toXdr("base64")));
  });

  it("con passkey: firma execute de su cuenta, y paga otro", async () => {
    const net = network();
    const sign = signing();
    const prepared = await chainStudio(STUDIO, { server: net.server, signing: sign }).prepare({ kind: "passkey", address: ACCOUNT }, { fn: "retire", slug: "mi-juego" });
    expect(await prepared.send(() => {})).toEqual({ hash: HASH });
    expect(sign.passkey).toHaveBeenCalledTimes(1);
    expect(sign.relay).toHaveBeenCalledTimes(1);
    expect(sign.wallet).not.toHaveBeenCalled();
  });

  it("si la red pide autorizar algo más, no se llega a pedir la firma", async () => {
    const transfer = bySource(invocation(new xdr.InvokeContractArgs({ contractAddress: new Address(OTHER).toScAddress(), functionName: "transfer", args: [] })));
    const sign = signing();
    const studio = chainStudio(STUDIO, { server: network({ extra: transfer }).server, signing: sign });
    expect(await codeOf(studio.prepare({ kind: "wallet", address: WALLET }, publish))).toBe("auth_unexpected");
    expect(await codeOf(studio.prepare({ kind: "passkey", address: ACCOUNT }, publish))).toBe("auth_unexpected");
    expect(sign.wallet).not.toHaveBeenCalled();
    expect(sign.passkey).not.toHaveBeenCalled();
  });

  it("los errores del contrato llegan con su nombre", async () => {
    for (const [n, code] of [[1, "bad_request"], [2, "name_taken"], [3, "not_found"], [4, "retired"]] as const) {
      const net = network({ error: `HostError: Error(Contract, #${n})` });
      expect(await codeOf(chainStudio(STUDIO, { server: net.server, signing: signing() }).prepare({ kind: "wallet", address: WALLET }, publish)), String(n)).toBe(code);
    }
    expect((studioSimulationError("otra cosa") as ArcadeError).code).toBe("failed");
  });

  it("si el autor cancela, no sale nada", async () => {
    const net = network();
    const sign = signing({ wallet: vi.fn(async () => Promise.reject(new Error("User rejected the request"))) });
    const prepared = await chainStudio(STUDIO, { server: net.server, signing: sign }).prepare({ kind: "wallet", address: WALLET }, publish);
    expect(await codeOf(prepared.send(() => {}))).toBe("cancelled");
    expect(net.spies.sendTransaction).not.toHaveBeenCalled();
  });
});

describe("qué transacción firmó cada versión", () => {
  const wanted = { author: WALLET, slug: "mi-juego", build: BUILD, meta: META, version: 2 };

  it("cuenta sólo el evento de ese contrato, con todo igual", async () => {
    expect(publishedIn([published(WALLET)], STUDIO)).toEqual([wanted]);
    expect(publishedIn([published(WALLET, { from: OTHER })], STUDIO), "otro contrato puede publicar lo que quiera").toEqual([]);
    const net = network();
    expect(await wasSignedIn(HASH, STUDIO, wanted, net.server)).toBe(true);
    for (const over of [{ author: ACCOUNT }, { slug: "otro" }, { build: META }, { version: 3 }]) expect(await wasSignedIn(HASH, STUDIO, { ...wanted, ...over }, net.server), JSON.stringify(over)).toBe(false);
    net.spies.getTransaction.mockResolvedValue({ status: rpc.Api.GetTransactionStatus.FAILED } as never);
    expect(await wasSignedIn(HASH, STUDIO, wanted, net.server)).toBe(false);
  });
});

it("cada error que puede ver el autor tiene su texto en los dos idiomas", () => {
  const skip = new Set(["day_closed", "day_not_open", "illegal", "score_mismatch"]);
  for (const lang of ["es", "en"] as const) {
    const { errors } = getDictionary(lang).studio;
    for (const code of ARCADE_ERRORS) if (!skip.has(code)) expect(errors[code], `${lang} ${code}`).toBeTruthy();
    for (const code of ["off", "closed", "bad_request", "not_signed", "retired", "wrong_key", "too_big", "name_taken", "queue_full", "hub_full", "author_limit", "month_limit", "not_found", "changed", "missing_pack", "storage", "network"]) {
      expect(errors[code], `${lang} ${code}`).toBeTruthy();
    }
  }
});
