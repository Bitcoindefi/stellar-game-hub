import { Account, Address, Contract, Keypair, StrKey, TransactionBuilder, nativeToScVal, xdr } from "@stellar/stellar-sdk";
import { describe, expect, it } from "vitest";
import { submitArgs } from "@/lib/stellar/arcade-chain";
import { autoplay, autoplayLights } from "@/lib/stellar/arcade-fake";
import { movesFromText, replayRun } from "@/lib/daily/moves";
import { stellar } from "@/lib/stellar/config";
import { checkRun, runInTransaction, tamperRun, type SentRun } from "@/lib/stellar/verify-run";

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

const hashOf = (tx: { hash(): Uint8Array }) => Buffer.from(tx.hash()).toString("hex");

/** Un contrato que guarda esa partida como la mejor del día, o ninguna. */
const arcadeWith = (best: { score: number; moves: string; count: number } | null, seed: string | null = SEED) => ({
  boardSeed: async () => seed,
  run: async () => best && { ...best, over: false },
});

describe("la partida que viaja en una transacción", () => {
  it("con wallet: la llamada directa a submit", () => {
    const tx = transaction(ARCADE, "submit", submitArgs(wallet.publicKey(), submission));
    expect(runInTransaction(tx.toXdr(), hashOf(tx), ARCADE)).toEqual(sent({ player: wallet.publicKey() }));
  });
  it("con passkey: adentro de execute, y también si la comisión la paga otra cuenta", () => {
    const tx = viaAccount();
    expect(runInTransaction(tx.toXdr(), hashOf(tx), ARCADE)).toEqual(sent());
    tx.sign(wallet);
    const paid = TransactionBuilder.buildFeeBumpTransaction(Keypair.random(), "400", tx, stellar.networkPassphrase);
    expect(runInTransaction(paid.toXdr(), hashOf(paid), ARCADE)).toEqual(sent());
  });
  it("otro contrato u otra función no cuentan", () => {
    const tx = viaAccount();
    expect(runInTransaction(tx.toXdr(), hashOf(tx), contract(9))).toBeNull();
    const open = transaction(ARCADE, "open_day", []);
    expect(runInTransaction(open.toXdr(), hashOf(open), ARCADE)).toBeNull();
  });
  it("un servidor que contesta otra transacción no pasa", () => {
    expect(() => runInTransaction(viaAccount().toXdr(), "ab".repeat(32), ARCADE)).toThrow(/different transaction/);
  });
  it("con textos en lugar de direcciones no hay partida que mostrar", () => {
    const [player, , ...rest] = submitArgs(ACCOUNT, submission);
    const tx = transaction(ARCADE, "submit", [player, nativeToScVal("\u001b[2J OK. The contract stored this run"), ...rest]);
    expect(runInTransaction(tx.toXdr(), hashOf(tx), ARCADE)).toBeNull();
  });
});

describe("la comparación con el contrato", () => {
  const same = { score: played.score, moves: played.moves, count: played.count };
  it("coincide cuando el contrato guardó esa partida con ese puntaje", async () => {
    expect(await checkRun(arcadeWith(same), "2048", sent(), null)).toMatchObject({ outcome: "match", stored: played.score, local: { score: played.score } });
  });
  it("avisa si el contrato guardó otro puntaje para las mismas jugadas", async () => {
    expect((await checkRun(arcadeWith({ ...same, score: played.score + 4 }), "2048", sent(), null)).outcome).toBe("mismatch");
  });
  it("una partida superada sigue siendo legal; una mejor que la guardada no puede pasar", async () => {
    const better = autoplay(SEED, 200);
    const longer = sent({ moves: better.moves, count: better.count });
    expect((await checkRun(arcadeWith(better), "2048", sent(), played.score)).outcome).toBe("improved");
    expect((await checkRun(arcadeWith(better), "2048", sent(), played.score + 4)).outcome).toBe("mismatch");
    expect((await checkRun(arcadeWith(same), "2048", longer, better.score)).outcome).toBe("mismatch");
  });
  it("sin el evento del contrato no da por recibida una partida que el contrato no guarda", async () => {
    const better = autoplay(SEED, 120);
    expect((await checkRun(arcadeWith(better), "2048", sent(), null)).outcome).toBe("unconfirmed");
    expect((await checkRun(arcadeWith(same), "2048", sent({ moves: better.moves, count: better.count }), null)).outcome).toBe("unconfirmed");
  });
  it("en otro tablero la partida no es legal", async () => {
    expect((await checkRun(arcadeWith(same, "3c".repeat(32)), "2048", sent(), null)).outcome).toBe("illegal");
  });
  it("sin semilla o sin partida, no se puede comprobar", async () => {
    expect((await checkRun(arcadeWith(null, null), "2048", sent(), null)).outcome).toBe("expired");
    expect((await checkRun(arcadeWith(null), "2048", sent(), null)).outcome).toBe("expired");
  });
});

describe("la partida retocada", () => {
  const direction = (moves: string, i: number) => (movesFromText(moves)[i >> 2] >> ((i % 4) * 2)) & 3;
  it("cambia una sola jugada, por la contraria, y dice cuál", () => {
    const { moves, move, from, to } = tamperRun("2048", sent());
    const changed = Array.from({ length: played.count }, (_, i) => i).filter((i) => direction(moves, i) !== direction(played.moves, i));
    expect(changed).toEqual([move - 1]);
    expect([from, to].sort()).toEqual(["up", "down"].includes(from) ? ["down", "up"] : ["left", "right"]);
  });
  it("no vuelve a dar el mismo puntaje", () => {
    expect(replayRun("2048", SEED, tamperRun("2048", sent()).moves, played.count)?.score).not.toBe(played.score);
  });
  it("en Apagón, con un toque corrido el edificio no queda a oscuras", async () => {
    const dark = autoplayLights(SEED, 1);
    const run = sent({ moves: dark.moves, count: dark.count });
    expect(await checkRun(arcadeWith(dark), "apagon", run, null)).toMatchObject({ outcome: "match", stored: 98 });
    const { moves, move, from, to } = tamperRun("apagon", run);
    expect(replayRun("apagon", SEED, moves, dark.count)).toBeNull();
    expect([move, from === to]).toEqual([Math.floor(dark.count / 2) + 1, false]);
  });
});
