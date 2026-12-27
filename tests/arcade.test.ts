import { Account, Address, Keypair, SorobanDataBuilder, StrKey, TransactionBuilder, nativeToScVal, rpc, xdr } from "@stellar/stellar-sdk";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { movesFromText } from "@/lib/daily/moves";
import { getDictionary } from "@/lib/i18n";
import { ARCADE_ERRORS, ArcadeError, SEND_EXPIRES_MS, readAddresses, type Submission } from "@/lib/stellar/arcade";
import { assertOnlyThisCall } from "@/lib/stellar/arcade-auth";
import { asArcadeError, chainArcade, simulationError, submitArgs, type Signing } from "@/lib/stellar/arcade-chain";
import { autoplay } from "@/lib/stellar/arcade-fake";
import { stellar } from "@/lib/stellar/config";
import { MAX_FEE, forgetPayer, payAndSend, type Payload } from "@/lib/stellar/payer";

const contract = (n: number) => StrKey.encodeContract(Buffer.alloc(32, n));
const ARCADE = contract(1);
const RULES = contract(2);
const ACCOUNT = contract(3);
const OTHER = contract(4);
const wallet = Keypair.random();
const WALLET = wallet.publicKey();
const HASH = "ab".repeat(32);

const played = autoplay("ef".repeat(32), 120);
const submission: Submission = { rules: RULES, day: 20_815, moves: played.moves, count: played.count, score: played.score };

const sym = (text: string) => nativeToScVal(text, { type: "symbol" });
const struct = (value: Record<string, xdr.ScVal>) =>
  xdr.ScVal.scvMap(Object.keys(value).sort().map((key) => new xdr.ScMapEntry({ key: sym(key), val: value[key] })));
const u32 = (n: number) => nativeToScVal(n, { type: "u32" });
const u64 = (n: number) => nativeToScVal(BigInt(n), { type: "u64" });

const verified = (score: number) => struct({ score: u64(score), best_today: xdr.ScVal.scvBool(true), streak: u32(3), new_badges: u32(1) });
const callTo = (to: string, functionName: string, args: xdr.ScVal[]) =>
  new xdr.InvokeContractArgs({ contractAddress: new Address(to).toScAddress(), functionName, args });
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

const submitCall = (player: string, change: Partial<Submission> = {}) => callTo(ARCADE, "submit", submitArgs(player, { ...submission, ...change }));
const executeCall = (account: string, inner = submitArgs(account, submission)) =>
  callTo(account, "execute", [new Address(ARCADE).toScVal(), sym("submit"), xdr.ScVal.scvVec(inner)]);

const code = async (promise: Promise<unknown>) => {
  try {
    await promise;
  } catch (e) {
    return (e as ArcadeError).code;
  }
  return "sin error";
};
const codeOf = (fn: () => unknown) => code(Promise.resolve().then(fn));

describe("las direcciones", () => {
  it("con direcciones nulas o mal escritas la función queda apagada", () => {
    expect(readAddresses({ network: "testnet", arcade: null, rules: { "2048": null } })).toBeNull();
    expect(readAddresses({ network: "testnet", arcade: ARCADE, rules: { "2048": null } })).toBeNull();
    expect(readAddresses({ network: "testnet", arcade: "CORTA", rules: { "2048": RULES } })).toBeNull();
    expect(readAddresses({ network: "mainnet", arcade: ARCADE, rules: { "2048": RULES } })).toBeNull();
    expect(readAddresses({})).toBeNull();
  });
  it("con las dos, queda prendida", () => {
    expect(readAddresses({ network: "testnet", arcade: ARCADE, rules: { "2048": RULES } })).toEqual({ arcade: ARCADE, rules: { "2048": RULES } });
  });
});

describe("lo que se le hace firmar al jugador", () => {
  it("con wallet: la transacción, para arcade.submit con esos argumentos", async () => {
    const wanted = submitCall(WALLET);
    expect(await codeOf(() => assertOnlyThisCall([bySource(invocation(submitCall(WALLET)))], WALLET, wanted, "transaction"))).toBe("sin error");
    const bad: [string, xdr.SorobanAuthorizationEntry[]][] = [
      ["ninguna autorización", []],
      ["dos autorizaciones", [bySource(invocation(wanted)), bySource(invocation(wanted))]],
      ["otro contrato", [bySource(invocation(callTo(OTHER, "submit", submitArgs(WALLET, submission))))]],
      ["otra función", [bySource(invocation(callTo(ARCADE, "transfer", submitArgs(WALLET, submission))))]],
      ["otro día", [bySource(invocation(submitCall(WALLET, { day: 1 })))]],
      ["otras jugadas", [bySource(invocation(submitCall(WALLET, { count: submission.count - 1 })))]],
      ["una llamada adentro", [bySource(invocation(wanted, [invocation(callTo(OTHER, "transfer", []))]))]],
      ["otra credencial", [byAccount(WALLET, invocation(wanted))]],
    ];
    for (const [what, entries] of bad) expect(await codeOf(() => assertOnlyThisCall(entries, WALLET, wanted, "transaction")), what).toBe("auth_unexpected");
  });

  it("con passkey: execute de su propia cuenta, y nada más", async () => {
    const wanted = executeCall(ACCOUNT);
    expect(await codeOf(() => assertOnlyThisCall([byAccount(ACCOUNT, invocation(executeCall(ACCOUNT)))], ACCOUNT, wanted, "entry"))).toBe("sin error");
    const bad: [string, xdr.SorobanAuthorizationEntry[]][] = [
      ["otra cuenta", [byAccount(OTHER, invocation(wanted))]],
      ["execute hacia otro lado", [byAccount(ACCOUNT, invocation(callTo(ACCOUNT, "execute", [new Address(OTHER).toScVal(), sym("transfer"), xdr.ScVal.scvVec([])])))]],
      ["cambiar los firmantes", [byAccount(ACCOUNT, invocation(callTo(ACCOUNT, "add_signer", [])))]],
      ["una llamada adentro", [byAccount(ACCOUNT, invocation(wanted, [invocation(callTo(OTHER, "transfer", []))]))]],
      ["credencial de la transacción", [bySource(invocation(wanted))]],
    ];
    for (const [what, entries] of bad) expect(await codeOf(() => assertOnlyThisCall(entries, ACCOUNT, wanted, "entry")), what).toBe("auth_unexpected");
  });
});

/** Un RPC de mentira que contesta como la red. */
function network({ score = submission.score, auth, error, existing = [WALLET] }: { score?: number; auth?: xdr.SorobanAuthorizationEntry[]; error?: string; existing?: string[] } = {}) {
  const sent: string[] = [];
  const server = {
    getAccount: vi.fn(async (id: string) => {
      if (existing.includes(id)) return new Account(id, "5");
      throw new Error(`Account not found: ${id}`);
    }),
    getLatestLedger: vi.fn(async () => ({ sequence: 1000 })),
    simulateTransaction: vi.fn(async (tx: { operations: { func: xdr.HostFunction; auth?: xdr.SorobanAuthorizationEntry[] }[] }) => {
      const { func } = tx.operations[0];
      if (func.type !== "hostFunctionTypeInvokeContract") throw new Error("función");
      const call = func.invokeContract;
      const name = call.functionName.toString();
      if (error && name === "submit") return { _parsed: true, id: "1", latestLedger: 1, events: [], error };
      const reply: Record<string, xdr.ScVal> = {
        submit: verified(score),
        execute: xdr.ScVal.scvVoid(),
        open_day: xdr.ScVal.scvVoid(),
        day: u32(submission.day),
        board_seed: xdr.ScVal.scvBytes(Buffer.alloc(32, 5)),
        top: xdr.ScVal.scvVec([struct({ player: new Address(ACCOUNT).toScVal(), score: u64(900), count: u32(80) })]),
        run: struct({ score: u64(submission.score), count: u32(submission.count), moves: xdr.ScVal.scvBytes(movesFromText(submission.moves)), over: xdr.ScVal.scvBool(true) }),
        profile: struct({ best: u64(900), runs: u32(4), streak: u32(3), last_day: u32(submission.day), badges: u32(3) }),
      };
      const needed = name === "submit" ? [bySource(invocation(call))] : name === "execute" ? [byAccount(ACCOUNT, invocation(call))] : [];
      return {
        _parsed: true, id: "1", latestLedger: 1, events: [], minResourceFee: "5000", transactionData: new SorobanDataBuilder(),
        result: { auth: auth ?? needed, retval: reply[name] },
      };
    }),
    sendTransaction: vi.fn(async (tx: { toXdr(): string }) => {
      sent.push(tx.toXdr());
      return { status: "PENDING", hash: HASH };
    }),
    pollTransaction: vi.fn(async () => ({
      status: rpc.Api.GetTransactionStatus.SUCCESS,
      events: { transactionEventsXdr: [], contractEventsXdr: [[verifiedEvent(submission.score)]] },
    })),
  };
  return { server: server as unknown as rpc.Server, spies: server, sent };
}

/** El contrato no tiene guardada ninguna partida del jugador. */
function withoutRun(net: ReturnType<typeof network>) {
  const simulate = net.spies.simulateTransaction.getMockImplementation()!;
  net.spies.simulateTransaction.mockImplementation(async (tx) => {
    const result = await simulate(tx);
    const { func } = tx.operations[0];
    const reads = func.type === "hostFunctionTypeInvokeContract" && func.invokeContract.functionName.toString() === "run";
    return reads ? ({ ...result, result: { auth: [], retval: xdr.ScVal.scvVoid() } } as never) : result;
  });
}

let eventPlayer = WALLET;
function verifiedEvent(score: number, from = ARCADE) {
  return new xdr.ContractEvent({
    ext: xdr.ExtensionPoint.fromXdr("AAAAAA==", "base64"),
    contractId: new Address(from).toScAddress().value as xdr.ContractId,
    type: xdr.ContractEventType.contract,
    body: xdr.ContractEventBody.v0(
      new xdr.ContractEventV0({
        topics: [sym("verified"), new Address(RULES).toScVal(), new Address(eventPlayer).toScVal()],
        data: struct({ day: u32(submission.day), score: u64(score) }),
      }),
    ),
  });
}

const signing = (change: Partial<Signing> = {}): Signing => ({
  // La passkey devuelve la misma llamada, con la firma puesta (acá, sin firma).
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
  ...change,
});

const client = (net: ReturnType<typeof network>, sign = signing()) =>
  chainArcade({ arcade: ARCADE, rules: { "2048": RULES } }, { server: net.server, signing: sign });
const byWallet = { kind: "wallet" as const, address: WALLET };
const byPasskey = { kind: "passkey" as const, address: ACCOUNT };

beforeEach(() => {
  forgetPayer();
  eventPlayer = WALLET;
  vi.spyOn(console, "info").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("leer el contrato", () => {
  it("no firma ni manda nada", async () => {
    const net = network();
    const sign = signing();
    const arcade = client(net, sign);
    expect(await arcade.day()).toBe(submission.day);
    expect(await arcade.boardSeed(RULES, 1, WALLET)).toBe("05".repeat(32));
    expect(await arcade.top(RULES, 1)).toEqual([{ player: ACCOUNT, score: 900, count: 80 }]);
    expect(await arcade.run(RULES, 1, WALLET)).toEqual({ score: submission.score, count: submission.count, moves: submission.moves, over: true });
    expect(await arcade.profile(RULES, WALLET)).toEqual({ best: 900, runs: 4, streak: 3, lastDay: submission.day, badges: 3 });
    expect(net.sent).toEqual([]);
    expect(sign.wallet).not.toHaveBeenCalled();
    expect(sign.passkey).not.toHaveBeenCalled();
  });
});

describe("enviar con una wallet", () => {
  it("una firma, y el resultado es el que publicó el contrato", async () => {
    const net = network();
    const sign = signing();
    const prepared = await client(net, sign).prepare(byWallet, submission);
    expect(sign.wallet, "preparar no pide la firma").not.toHaveBeenCalled();
    const stages: string[] = [];
    const receipt = await prepared.send((s) => stages.push(s.stage));
    expect(sign.wallet).toHaveBeenCalledTimes(1);
    expect(stages).toEqual(["signing", "replaying"]);
    expect(receipt).toEqual({ score: submission.score, bestToday: true, streak: 3, newBadges: 1, hash: HASH });
    expect(net.sent).toHaveLength(1);
  });

  it("una cuenta que no existe en testnet se avisa antes de firmar", async () => {
    expect(await code(client(network({ existing: [] })).prepare(byWallet, submission))).toBe("no_account");
  });

  it("si la simulación pide autorizar otra cosa, no se llega a firmar", async () => {
    const auth = [bySource(invocation(submitCall(WALLET), [invocation(callTo(OTHER, "transfer", []))]))];
    const sign = signing();
    expect(await code(client(network({ auth }), sign).prepare(byWallet, submission))).toBe("auth_unexpected");
    expect(sign.wallet).not.toHaveBeenCalled();
  });

  it("si el contrato calcula otro puntaje, no se llega a firmar", async () => {
    expect(await code(client(network({ score: submission.score + 4 })).prepare(byWallet, submission))).toBe("score_mismatch");
  });

  it("si la wallet devuelve otra transacción, no sale", async () => {
    const net = network();
    const sign = signing({
      wallet: async (_kind, tx) => {
        const other = TransactionBuilder.cloneFrom(TransactionBuilder.fromXdr(tx, stellar.networkPassphrase) as never, { fee: "999999" }).build();
        other.sign(wallet);
        return other.toXdr();
      },
    });
    const prepared = await client(net, sign).prepare(byWallet, submission);
    expect(await code(prepared.send(() => {}))).toBe("wallet_changed");
    expect(net.sent).toEqual([]);
  });

  it("cancelar no manda nada", async () => {
    const net = network();
    const sign = signing({ wallet: async () => Promise.reject({ code: -4, message: "The user rejected this request." }) });
    const prepared = await client(net, sign).prepare(byWallet, submission);
    expect(await code(prepared.send(() => {}))).toBe("cancelled");
    expect(net.sent).toEqual([]);
  });

  it("un evento de otro contrato no cuenta como verificación", async () => {
    const net = network();
    net.spies.pollTransaction.mockResolvedValue({
      status: rpc.Api.GetTransactionStatus.SUCCESS,
      events: { transactionEventsXdr: [], contractEventsXdr: [[verifiedEvent(999_999, OTHER)]] },
    });
    const prepared = await client(net).prepare(byWallet, submission);
    expect(await code(prepared.send(() => {}))).toBe("failed");
  });
});

describe("enviar con passkey", () => {
  beforeEach(() => {
    eventPlayer = ACCOUNT;
  });

  it("una huella, paga el relayer y el hub no manda ninguna transacción", async () => {
    const net = network();
    const sign = signing();
    const prepared = await client(net, sign).prepare(byPasskey, submission);
    expect(sign.passkey).not.toHaveBeenCalled();
    const receipt = await prepared.send(() => {});
    expect(receipt.score).toBe(submission.score);
    expect(sign.passkey).toHaveBeenCalledTimes(1);
    expect(sign.relay).toHaveBeenCalledTimes(1);
    expect(net.sent).toEqual([]);
  });

  it("si el relayer la rechaza, paga una cuenta descartable con la misma firma y sin guardar nada", async () => {
    const funded: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      funded.push(new URL(url).searchParams.get("addr") ?? "");
      return new Response("{}");
    }));
    const setItem = vi.fn();
    vi.stubGlobal("localStorage", { getItem: () => null, setItem, removeItem: vi.fn() });
    const net = network();
    net.spies.getAccount.mockImplementation(async (id: string) => new Account(id, "1"));
    const payloads: Payload[] = [];
    const sign = signing({
      relay: vi.fn(async (payload: Payload) => {
        payloads.push(payload);
        return { state: "refused" as const, detail: "Origin is not allowed" };
      }),
    });
    const arcade = client(net, sign);
    await (await arcade.prepare(byPasskey, submission)).send(() => {});
    expect(sign.passkey, "no se pide otra huella").toHaveBeenCalledTimes(1);
    expect(funded).toHaveLength(1);
    const tx = TransactionBuilder.fromXdr(net.sent[0], stellar.networkPassphrase) as unknown as { source: string; operations: { func: xdr.HostFunction; auth: xdr.SorobanAuthorizationEntry[] }[] };
    expect(tx.source).toBe(funded[0]);
    expect(tx.operations[0].func.toXdr("base64")).toBe(payloads[0].func);
    expect(tx.operations[0].auth.map((e) => e.toXdr("base64"))).toEqual(payloads[0].auth);
    expect(setItem).not.toHaveBeenCalled();

    // La segunda vez ya no se le pregunta al relayer ni se fondea otra cuenta.
    await (await arcade.prepare(byPasskey, submission)).send(() => {});
    expect(sign.relay).toHaveBeenCalledTimes(1);
    expect(funded).toHaveLength(1);
  });

  it("sin relayer y sin Friendbot, se dice que nadie paga", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 503 })));
    const net = network();
    withoutRun(net);
    const sign = signing({ relay: async () => ({ state: "refused", detail: "no" }) });
    const prepared = await client(net, sign).prepare(byPasskey, submission);
    expect(await code(prepared.send(() => {}))).toBe("nobody_pays");
  });

  it("si el kit devuelve otra llamada firmada, no sale", async () => {
    const net = network();
    const sign = signing({
      passkey: async (_account, call) => ({ func: xdr.HostFunction.hostFunctionTypeInvokeContract(callTo(ACCOUNT, "upgrade", [])).toXdr("base64"), auth: call.simulationResult.auth }),
    });
    const prepared = await client(net, sign).prepare(byPasskey, submission);
    expect(await code(prepared.send(() => {}))).toBe("auth_unexpected");
    expect(sign.relay).not.toHaveBeenCalled();
  });
});

describe("abrir el día", () => {
  it("lo paga la cuenta descartable: no firma nadie y no se le pregunta al relayer", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}")));
    const net = network();
    net.spies.getAccount.mockImplementation(async (id: string) => new Account(id, "1"));
    const sign = signing();
    await client(net, sign).openDay();
    expect(net.sent).toHaveLength(1);
    const tx = TransactionBuilder.fromXdr(net.sent[0], stellar.networkPassphrase) as unknown as { operations: { func: xdr.HostFunction; auth?: unknown[] }[] };
    expect(tx.operations[0].func.toXdr("base64")).toBe(xdr.HostFunction.hostFunctionTypeInvokeContract(callTo(ARCADE, "open_day", [])).toXdr("base64"));
    expect(tx.operations[0].auth ?? []).toEqual([]);
    for (const spy of [sign.wallet, sign.passkey, sign.relay]) expect(spy).not.toHaveBeenCalled();
  });

  it("si Friendbot no responde se dice, y una wallet puede pagarlo con una firma", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 503 })));
    const net = network();
    const sign = signing();
    const arcade = client(net, sign);
    expect(await code(arcade.openDay())).toBe("nobody_pays");
    expect(net.sent).toEqual([]);
    await arcade.openDay(byWallet);
    expect(sign.wallet).toHaveBeenCalledTimes(1);
    expect(net.sent).toHaveLength(1);
  });

  it("si abrir el día pide autorizar algo, no se firma", async () => {
    const sign = signing();
    expect(await code(client(network({ auth: [bySource(invocation(callTo(OTHER, "transfer", [])))] }), sign).openDay(byWallet))).toBe("auth_unexpected");
    expect(sign.wallet).not.toHaveBeenCalled();
  });
});

describe("una partida que salió y no se supo más", () => {
  it("sin confirmación queda sin confirmar, con su hash", async () => {
    const net = network();
    net.spies.pollTransaction.mockResolvedValue({ status: rpc.Api.GetTransactionStatus.NOT_FOUND } as never);
    const prepared = await client(net).prepare(byWallet, submission);
    const error = await prepared.send(() => {}).catch((e) => e as ArcadeError);
    expect(error).toMatchObject({ code: "unconfirmed", hash: HASH });
  });

  it("un corte después de firmar nunca se cuenta como cancelada", async () => {
    const net = network();
    net.spies.pollTransaction.mockRejectedValue(new DOMException("The operation was aborted", "AbortError"));
    const prepared = await client(net).prepare(byWallet, submission);
    expect(await prepared.send(() => {}).catch((e) => e as ArcadeError)).toMatchObject({ code: "unconfirmed", hash: HASH });

    const down = network();
    down.spies.sendTransaction.mockRejectedValue(new TypeError("Failed to fetch"));
    const other = await client(down).prepare(byWallet, submission);
    expect(await code(other.send(() => {}))).toBe("network");
  });

  it("se encuentra después por su hash, o porque ya está en el contrato", async () => {
    const net = network();
    expect(await client(net).settle(WALLET, submission, { hash: HASH, wait: true })).toMatchObject({ state: "verified", receipt: { hash: HASH } });
    expect(await client(net).settle(WALLET, submission, { hash: null, wait: false })).toMatchObject({ state: "verified", receipt: { hash: null, score: submission.score } });
  });

  it("si la transacción falló, se puede volver a mandar", async () => {
    const net = network();
    net.spies.pollTransaction.mockResolvedValue({ status: rpc.Api.GetTransactionStatus.FAILED, resultXdr: { toXdr: () => "x" } } as never);
    expect(await client(net).settle(WALLET, submission, { hash: HASH, wait: true })).toEqual({ state: "rejected" });
  });

  it("la que nunca entró se distingue de la que no se pudo consultar", async () => {
    const net = network();
    withoutRun(net);
    net.spies.pollTransaction.mockResolvedValue({ status: rpc.Api.GetTransactionStatus.NOT_FOUND } as never);
    const arcade = client(net);
    const prepared = await arcade.prepare(byWallet, submission);
    expect(await code(prepared.send(() => {}))).toBe("unconfirmed");
    // Cuando el hub la da por vencida, la transacción ya no puede entrar a la red.
    const tx = TransactionBuilder.fromXdr(net.sent[0], stellar.networkPassphrase) as unknown as { timeBounds: { maxTime: string } };
    expect(Number(tx.timeBounds.maxTime) * 1000).toBeLessThan(Date.now() + SEND_EXPIRES_MS);

    net.spies.pollTransaction.mockClear();
    expect(await arcade.settle(WALLET, submission, { hash: HASH, wait: false })).toEqual({ state: "missing" });
    expect(net.spies.pollTransaction).toHaveBeenCalledWith(HASH, expect.objectContaining({ attempts: 1 }));

    net.spies.pollTransaction.mockRejectedValue(new TypeError("Failed to fetch"));
    expect(await arcade.settle(WALLET, submission, { hash: HASH, wait: false })).toEqual({ state: "unknown" });
    net.spies.simulateTransaction.mockRejectedValue(new TypeError("Failed to fetch"));
    expect(await arcade.settle(WALLET, submission, { hash: null, wait: false })).toEqual({ state: "unknown" });
  });

  it("a un relayer que da el hash de algo que nunca salió no se le vuelve a pedir", async () => {
    eventPlayer = ACCOUNT;
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}")));
    const net = network();
    withoutRun(net);
    net.spies.getAccount.mockImplementation(async (id: string) => new Account(id, "1"));
    net.spies.pollTransaction.mockResolvedValueOnce({ status: rpc.Api.GetTransactionStatus.NOT_FOUND } as never);
    const sign = signing({ relay: vi.fn(async () => ({ state: "sent" as const, hash: "00".repeat(32) })) });
    const arcade = client(net, sign);
    expect(await code((await arcade.prepare(byPasskey, submission)).send(() => {}))).toBe("unconfirmed");
    expect((await (await arcade.prepare(byPasskey, submission)).send(() => {})).hash).toBe(HASH);
    expect(sign.relay).toHaveBeenCalledTimes(1);
    expect(net.sent).toHaveLength(1);
  });
});

describe("la cuenta descartable", () => {
  const openDay = () => xdr.HostFunction.hostFunctionTypeInvokeContract(callTo(ARCADE, "open_day", [])).toXdr("base64");

  it("si Friendbot dice que sí y no la fondea, se olvida y la próxima prueba con otra", async () => {
    vi.useFakeTimers();
    const funded: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      funded.push(new URL(url).searchParams.get("addr") ?? "");
      return new Response("{}", { status: funded.length === 1 ? 400 : 200 });
    }));
    const net = network();
    net.spies.getAccount.mockImplementation(async (id: string) => {
      if (id === funded[0]) throw new Error(`Account not found: ${id}`);
      return new Account(id, "1");
    });
    const arcade = client(net);
    const first = code(arcade.openDay());
    await vi.advanceTimersByTimeAsync(10_000);
    expect(await first).toBe("nobody_pays");
    const second = code(arcade.openDay());
    await vi.advanceTimersByTimeAsync(10_000);
    expect(await second).toBe("sin error");
    expect(funded).toHaveLength(2);
    vi.useRealTimers();
  });

  it("dos envíos a la vez salen uno atrás del otro, con secuencias distintas", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}")));
    const net = network();
    let sequence = 1;
    net.spies.getAccount.mockImplementation(async (id: string) => new Account(id, String(sequence)));
    // La secuencia de la cuenta avanza cuando la red confirma, no cuando se manda.
    const confirmed = net.spies.pollTransaction.getMockImplementation()!;
    net.spies.pollTransaction.mockImplementation(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
      sequence++;
      return confirmed();
    });
    const pay = () => payAndSend(net.server, { func: openDay(), auth: [] }, null);
    await Promise.all([pay(), pay(), pay()]);
    const used = net.sent.map((tx) => (TransactionBuilder.fromXdr(tx, stellar.networkPassphrase) as unknown as { sequence: string }).sequence);
    expect(used).toEqual(["2", "3", "4"]);
  });

  it("un envío que falla no traba la cola", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}")));
    const net = network();
    net.spies.getAccount.mockImplementation(async (id: string) => new Account(id, "1"));
    net.spies.sendTransaction.mockResolvedValueOnce({ status: "ERROR", hash: HASH } as never);
    const pay = () => payAndSend(net.server, { func: openDay(), auth: [] }, null);
    expect(await Promise.all([code(pay()), code(pay())])).toEqual(["failed", "sin error"]);
  });
});

describe("el tope de comisión", () => {
  const costing = (stroops: number) => {
    const net = network();
    const simulate = net.spies.simulateTransaction.getMockImplementation()!;
    net.spies.simulateTransaction.mockImplementation(
      async (tx) => ({ ...(await simulate(tx)), minResourceFee: String(stroops), transactionData: new SorobanDataBuilder().setResourceFee(stroops) }) as never,
    );
    return net;
  };

  it("una partida pasa hasta con los precios más altos que se calcularon, 0,76 XLM", async () => {
    expect(await code(client(costing(7_600_000)).prepare(byWallet, submission))).toBe("sin error");
  });

  it("si la red pide más de 2 XLM no se llega a firmar, tampoco para abrir el día", async () => {
    const sign = signing();
    const arcade = client(costing(MAX_FEE), sign);
    expect(await code(arcade.prepare(byWallet, submission))).toBe("fee_too_high");
    expect(await code(arcade.prepare(byPasskey, submission))).toBe("fee_too_high");
    expect(await code(arcade.openDay(byWallet))).toBe("fee_too_high");
    expect(sign.wallet).not.toHaveBeenCalled();
    expect(sign.passkey).not.toHaveBeenCalled();
  });
});

describe("los errores se entienden", () => {
  it("cada código tiene su texto en los dos idiomas", () => {
    for (const lang of ["es", "en"] as const) {
      const { errors } = getDictionary(lang).daily;
      expect(Object.keys(errors).sort()).toEqual([...ARCADE_ERRORS].sort());
      for (const { title, body } of Object.values(errors)) expect(title && body).toBeTruthy();
    }
  });
  it("los del contrato, por su número", () => {
    const of = (n: number) => simulationError(`HostError: Error(Contract, #${n})\n\nEvent log`).code;
    expect([1, 2, 3, 4, 5, 6, 99].map(of)).toEqual(["day_not_open", "day_closed", "day_closed", "illegal", "illegal", "failed", "failed"]);
  });
  it("los de las wallets y la red", () => {
    expect(asArcadeError(Object.assign(new Error("The operation either timed out or was not allowed."), { name: "NotAllowedError" })).code).toBe("cancelled");
    expect(asArcadeError({ code: -3, message: "Please set the wallet first" }).code).toBe("session");
    expect(asArcadeError(new TypeError("Failed to fetch")).code).toBe("network");
    expect(asArcadeError("algo raro").code).toBe("failed");
  });
});
