import { Account, Address, Contract, Keypair, StrKey, TransactionBuilder, nativeToScVal, xdr } from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";
import { submitArgs } from "@/lib/stellar/arcade-chain";
import { autoplay } from "@/lib/stellar/arcade-fake";
import { stellar } from "@/lib/stellar/config";
import { checkRun, runInTransaction, type SentRun } from "@/lib/stellar/verify-run";

const contract = (n: number) => StrKey.encodeContract(Buffer.alloc(32, n));
const ARCADE = contract(1);
const RULES = contract(2);
const ACCOUNT = contract(3);
const wallet = Keypair.random();
const SEED = "ef".repeat(32);
const played = autoplay(SEED, 60);
const DAY = 20_815;
const submission = { rules: RULES, day: DAY, moves: played.moves, count: played.count, score: played.score };

function transaction(contractId: string, fn: string, args: xdr.ScVal[]) {
  return new TransactionBuilder(new Account(wallet.publicKey(), "1"), { fee: "100", networkPassphrase: stellar.networkPassphrase })
    .addOperation(new Contract(contractId).call(fn, ...args))
    .setTimeout(300)
    .build();
}

const viaAccount = () =>
  transaction(ACCOUNT, "execute", [new Address(ARCADE).toScVal(), nativeToScVal("submit", { type: "symbol" }), xdr.ScVal.scvVec(submitArgs(ACCOUNT, submission))]);

const sent = (change: Partial<SentRun> = {}): SentRun => ({ player: ACCOUNT, rules: RULES, day: DAY, moves: played.moves, count: played.count, ...change });

/** Un contrato que guarda esa partida como la mejor del día, o ninguna. */
const arcadeWith = (best: { score: number; moves: string; count: number } | null, seed: string | null = SEED) => ({
  boardSeed: async () => seed,
  run: async () => best && { ...best, over: false },
});

describe("la partida que viaja en una transacción", () => {
  it("con wallet: la llamada directa a submit", () => {
    const tx = transaction(ARCADE, "submit", submitArgs(wallet.publicKey(), submission));
    expect(runInTransaction(tx.toXdr(), ARCADE)).toEqual(sent({ player: wallet.publicKey() }));
  });
  it("con passkey: adentro de execute, y también si la comisión la paga otra cuenta", () => {
    const tx = viaAccount();
    expect(runInTransaction(tx.toXdr(), ARCADE)).toEqual(sent());
    tx.sign(wallet);
    const paid = TransactionBuilder.buildFeeBumpTransaction(Keypair.random(), "400", tx, stellar.networkPassphrase);
    expect(runInTransaction(paid.toXdr(), ARCADE)).toEqual(sent());
  });
  it("otro contrato u otra función no cuentan", () => {
    expect(runInTransaction(viaAccount().toXdr(), contract(9))).toBeNull();
    expect(runInTransaction(transaction(ARCADE, "open_day", []).toXdr(), ARCADE)).toBeNull();
  });
});

describe("la comparación con el contrato", () => {
  const same = { score: played.score, moves: played.moves, count: played.count };
  it("coincide cuando el contrato guardó esa partida con ese puntaje", async () => {
    expect(await checkRun(arcadeWith(same), sent())).toMatchObject({ outcome: "match", stored: played.score, local: { score: played.score } });
  });
  it("avisa si el contrato guardó otro puntaje para las mismas jugadas", async () => {
    expect((await checkRun(arcadeWith({ ...same, score: played.score + 4 }), sent())).outcome).toBe("mismatch");
  });
  it("una partida superada sigue siendo legal; una mejor que la guardada no puede pasar", async () => {
    const better = autoplay(SEED, 200);
    expect((await checkRun(arcadeWith(better), sent())).outcome).toBe("improved");
    expect((await checkRun(arcadeWith(same), sent({ moves: better.moves, count: better.count }))).outcome).toBe("mismatch");
  });
  it("en otro tablero la partida no es legal", async () => {
    expect((await checkRun(arcadeWith(same, "3c".repeat(32)), sent())).outcome).toBe("illegal");
  });
  it("sin semilla o sin partida, no se puede comprobar", async () => {
    expect((await checkRun(arcadeWith(null, null), sent())).outcome).toBe("expired");
    expect((await checkRun(arcadeWith(null), sent())).outcome).toBe("expired");
  });
});
