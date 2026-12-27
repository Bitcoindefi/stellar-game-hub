import { Address, nativeToScVal, rpc, scValToNative, type xdr } from "@stellar/stellar-sdk";
import { StudioError } from "@/lib/studio/registry";
import { ArcadeError } from "./arcade";
import { stellar } from "./config";
import { payAndSend } from "./payer";
import { addressVal, asArcadeError, hex, hubSigning, signedCalls, type Signing } from "./signed-call";
import type { Release, Studio, StudioAction } from "./studio";

/** El cliente de verdad del contrato `studio`. Se carga a demanda desde `getStudio()`, y lo usa también el servidor. */

const PAGE = 20;
/** Más juegos que estos de un mismo autor no se listan: el hub acepta cinco. */
const MAX_LISTED = 60;

/** Los errores del contrato, por su número (docs/studio.md). */
export function studioSimulationError(message: string): Error {
  const code = Number(/Error\(Contract, #(\d+)\)/.exec(message)?.[1]);
  const known = ({ 1: "bad_request", 2: "name_taken", 3: "not_found", 4: "retired" } as const)[code as 1 | 2 | 3 | 4];
  return known ? new StudioError(known, message.slice(0, 200)) : new ArcadeError("failed", message.slice(0, 400));
}

export function parseRelease(value: unknown): Release | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  if (!(v.build instanceof Uint8Array) || !(v.meta instanceof Uint8Array)) return null;
  return {
    slug: String(v.slug),
    author: String(v.author),
    build: hex(v.build),
    meta: hex(v.meta),
    version: Number(v.version),
    ledger: Number(v.ledger),
    retired: Boolean(v.retired),
  };
}

const string = (value: string) => nativeToScVal(value, { type: "string" });
const hash = (value: string) => nativeToScVal(Uint8Array.from(value.match(/../g) ?? [], (pair) => parseInt(pair, 16)), { type: "bytes" });
const u32 = (value: number) => nativeToScVal(value, { type: "u32" });

export function studioArgs(author: string, action: StudioAction): xdr.ScVal[] {
  const args = [addressVal(author), string(action.slug)];
  return action.fn === "publish" ? [...args, hash(action.build), hash(action.meta)] : args;
}

/** Lo que dice el evento `published` del contrato. */
export type PublishedEvent = { author: string; slug: string; build: string; meta: string; version: number };

export function publishedIn(events: readonly xdr.ContractEvent[], studio: string): PublishedEvent[] {
  return events.flatMap((event) => {
    if (!event.contractId || Address.contract(event.contractId.toBytes()).toString() !== studio) return [];
    const { topics, data } = event.body.value;
    const [name, author, slug] = topics.map((topic) => String(scValToNative(topic)));
    if (name !== "published") return [];
    const { build, meta, version } = scValToNative(data) as { build: Uint8Array; meta: Uint8Array; version: number };
    return [{ author, slug, build: hex(build), meta: hex(meta), version: Number(version) }];
  });
}

/**
 * Si esa transacción firmó esa versión. La red guarda los eventos unos días;
 * después no se puede saber, y contesta que no.
 */
export async function wasSignedIn(txHash: string, studio: string, wanted: PublishedEvent, server = new rpc.Server(stellar.rpcUrl)): Promise<boolean> {
  const tx = await server.getTransaction(txHash).catch(() => null);
  if (tx?.status !== rpc.Api.GetTransactionStatus.SUCCESS) return false;
  return publishedIn(tx.events.contractEventsXdr.flat(), studio).some(
    (e) => e.author === wanted.author && e.slug === wanted.slug && e.build === wanted.build && e.meta === wanted.meta && e.version === wanted.version,
  );
}

const asStudioError = (e: unknown) => (e instanceof StudioError ? e : asArcadeError(e));

export function chainStudio(studio: string, { server = new rpc.Server(stellar.rpcUrl), signing = hubSigning }: { server?: rpc.Server; signing?: Signing } = {}): Studio {
  const calls = signedCalls(server, signing, studioSimulationError);

  const read = (fn: string, ...args: xdr.ScVal[]) =>
    calls.read(studio, fn, args).catch((e) => {
      throw asStudioError(e);
    });

  async function confirmed(txHash: string): Promise<{ hash: string }> {
    // Cada segundo y medio, hasta un minuto: un ledger de testnet tarda unos cinco.
    const tx = await server.pollTransaction(txHash, { attempts: 40, sleepStrategy: () => 1500 }).catch((e) => {
      throw new ArcadeError("network", String(e), txHash);
    });
    if (tx.status === rpc.Api.GetTransactionStatus.NOT_FOUND) throw new ArcadeError("unconfirmed", undefined, txHash);
    if (tx.status !== rpc.Api.GetTransactionStatus.SUCCESS) throw new ArcadeError("failed", tx.status, txHash);
    return { hash: txHash };
  }

  return {
    id: studio,
    release: async (slug) => parseRelease(await read("release", string(slug))),
    async releasesOf(author) {
      const all: Release[] = [];
      for (let from = 0; from < MAX_LISTED; from += PAGE) {
        const page = await read("releases_of", addressVal(author), u32(from), u32(PAGE));
        const parsed = (Array.isArray(page) ? page : []).map(parseRelease).filter((r): r is Release => r !== null);
        all.push(...parsed);
        if (parsed.length < PAGE) break;
      }
      return all;
    },
    async prepare(signer, action) {
      const args = studioArgs(signer.address, action);
      try {
        if (signer.kind !== "passkey") {
          const call = await calls.byWallet(signer, studio, action.fn, args);
          return {
            send: (onSigned) =>
              call
                .sign()
                .then((txHash) => {
                  onSigned();
                  return confirmed(txHash);
                })
                .catch((e) => {
                  throw asStudioError(e);
                }),
          };
        }
        const [, call] = await Promise.all([
          // Directo al contrato, así un error llega con su número: por `execute` la red lo tapa.
          calls.read(studio, action.fn, args),
          calls.byPasskey(signer.address, studio, action.fn, args),
        ]);
        return {
          send: (onSigned) =>
            call
              .sign()
              .then(async (payload) => {
                onSigned();
                return confirmed(await payAndSend(server, payload, signing.relay));
              })
              .catch((e) => {
                throw asStudioError(e);
              }),
        };
      } catch (e) {
        throw asStudioError(e);
      }
    },
  };
}
