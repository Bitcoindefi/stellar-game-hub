import { Account, Keypair, Operation, StrKey, TransactionBuilder } from "@stellar/stellar-sdk";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/passport-login/route";
import { getDictionary } from "@/lib/i18n";
import { buildChallenge, signerOf } from "@/lib/passport/challenge";
import { stellar } from "@/lib/stellar/config";

const KEY = "pk_prueba";
const owner = Keypair.random();
const stranger = Keypair.random();
const URL_ = "http://localhost/api/passport-login";

const builder = {
  github_username: "ana",
  display_name: "Ana",
  stellar_address: owner.publicKey(),
  bio: "secreta",
  projects: [{}, {}],
  visibility: { bio: false },
};

const passport = vi.fn();

beforeEach(() => {
  vi.stubEnv("STELLAR_PASSPORT_API_KEY", KEY);
  passport.mockImplementation(async () => Response.json({ builder }));
  vi.stubGlobal("fetch", passport);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  passport.mockReset();
});

const challengeFor = async (address: string) => (await GET(new NextRequest(`${URL_}?address=${address}`)).json()) as { tx: string; error?: string };

function sign(tx: string, ...keys: Keypair[]) {
  const parsed = TransactionBuilder.fromXdr(tx, stellar.networkPassphrase);
  parsed.sign(...keys);
  return parsed.toXdr();
}

async function send(body: unknown) {
  const res = await POST(new NextRequest(URL_, { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) }));
  return { status: res.status, body: await res.json() };
}

describe("entrar con Stellar Passport", () => {
  it("con la wallet del perfil se entra, y del perfil sale sólo lo visible", async () => {
    const { tx } = await challengeFor(owner.publicKey());
    const { status, body } = await send({ username: " ana ", tx: sign(tx, owner) });
    expect(status).toBe(200);
    expect(body).toMatchObject({ verified: true, address: owner.publicKey(), profile: { githubUsername: "ana", displayName: "Ana", projects: 2, bio: null } });
  });

  it("con otra wallet no se entra, y la respuesta no dice nada del perfil", async () => {
    const { tx } = await challengeFor(stranger.publicKey());
    const { body } = await send({ username: "ana", tx: sign(tx, stranger) });
    expect(body).toEqual({ verified: false, reason: "address_mismatch" });
  });

  it("saber la dirección ajena no alcanza: falta la firma, o es de otro", async () => {
    const { tx } = await challengeFor(owner.publicKey());
    for (const attempt of [tx, sign(tx, stranger), sign(tx, owner, stranger)]) {
      expect(await send({ username: "ana", tx: attempt })).toEqual({ status: 401, body: { error: "bad_signature" } });
    }
    expect(passport).not.toHaveBeenCalled();
  });

  it("un desafío que no armó el hub no sirve, aunque lo firme el dueño", async () => {
    expect(signerOf(KEY, sign(buildChallenge("pk_otra", owner.publicKey()), owner))).toBeNull();
    const own = new TransactionBuilder(new Account(owner.publicKey(), "-1"), { fee: "100", networkPassphrase: stellar.networkPassphrase })
      .addOperation(Operation.manageData({ name: "stellargame.vercel.app auth", value: "x" }))
      .setTimeout(300)
      .build();
    expect(signerOf(KEY, sign(own.toXdr(), owner))).toBeNull();
    expect(signerOf(KEY, "cualquier cosa")).toBeNull();
  });

  it("el desafío vence", async () => {
    const signed = sign(buildChallenge(KEY, owner.publicKey()), owner);
    expect(signerOf(KEY, signed)).toBe(owner.publicKey());
    vi.useFakeTimers({ now: Date.now() + 11 * 60_000 });
    expect(signerOf(KEY, signed)).toBeNull();
  });

  it("el desafío no se puede mandar a la red: su número de secuencia es 0", () => {
    const tx = TransactionBuilder.fromXdr(buildChallenge(KEY, owner.publicKey()), stellar.networkPassphrase);
    expect("sequence" in tx && tx.sequence).toBe("0");
  });

  it("una smart account no puede firmar el desafío, y una dirección inventada tampoco", async () => {
    for (const address of [StrKey.encodeContract(Buffer.alloc(32, 1)), "x", ""]) {
      expect((await challengeFor(address)).error).toBe("invalid_address");
    }
  });

  it("pedidos rotos o enormes se rechazan antes de llamar a Passport", async () => {
    expect((await send("{")).status).toBe(400);
    expect((await send("null")).status).toBe(400);
    expect((await send({ username: "ana" })).status).toBe(400);
    expect((await send("x".repeat(9_000))).status).toBe(413);
    const { tx } = await challengeFor(owner.publicKey());
    expect((await send({ username: "../admin", tx: sign(tx, owner) })).body).toEqual({ error: "invalid_username" });
    expect(passport).not.toHaveBeenCalled();
  });

  it("avisa cuando Passport no contesta, falla o no tiene ese perfil", async () => {
    const { tx } = await challengeFor(owner.publicKey());
    const signed = sign(tx, owner);
    const cases: [() => Promise<Response>, string][] = [
      [async () => Promise.reject(new Error("red")), "passport_unreachable"],
      [async () => new Response("", { status: 500 }), "passport_error"],
      [async () => new Response("<html>"), "passport_error"],
      [async () => new Response("", { status: 404 }), "not_found"],
    ];
    for (const [answer, error] of cases) {
      passport.mockImplementationOnce(answer);
      expect((await send({ username: "ana", tx: signed })).body.error).toBe(error);
    }
    passport.mockImplementationOnce(async () => Response.json({ builder: { ...builder, stellar_address: null } }));
    expect((await send({ username: "ana", tx: signed })).body).toEqual({ verified: false, reason: "no_address" });
  });

  it("sin la key del hub no hay desafío ni entrada", async () => {
    vi.stubEnv("STELLAR_PASSPORT_API_KEY", "");
    expect((await challengeFor(owner.publicKey())).error).toBe("not_configured");
    expect((await send({ username: "ana", tx: "x" })).status).toBe(503);
  });

  it("cada error tiene su texto en los dos idiomas", () => {
    for (const lang of ["es", "en"] as const) {
      const { errors } = getDictionary(lang).passport;
      for (const code of ["not_configured", "not_found", "invalid_username", "invalid_address", "address_mismatch", "no_address", "bad_signature", "passport_unreachable", "passport_error"]) {
        expect(errors[code], `${lang} ${code}`).toBeTruthy();
      }
    }
  });
});
