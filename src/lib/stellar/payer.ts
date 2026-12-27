import { Keypair, Operation, TransactionBuilder, rpc, xdr } from "@stellar/stellar-sdk";
import { fundWithFriendbot } from "./account";
import { ArcadeError } from "./arcade";
import { stellar } from "./config";

/**
 * Quién paga la comisión cuando el jugador no tiene con qué: una smart account
 * no puede pagar, y a nadie se le piden monedas para verificar una partida.
 *
 * Lo que se paga es una llamada ya firmada por el jugador ({ func, auth }), o
 * una que no necesita firma, como abrir el día. Quien paga no puede cambiarla,
 * y la firma sirve una sola vez, así que probar con un segundo pagador no
 * repite el envío ni vuelve a pedir la huella.
 *
 *  1. El relayer que el hub ya usa para crear cuentas (`relayerUrl`). El
 *     público de testnet, según su código, acepta sólo llamadas a la propia
 *     smart account (por eso el envío va por `execute`), hasta 0,1 XLM de
 *     recursos, 10 pedidos por minuto por IP, y sólo desde los sitios de su
 *     lista. El hub puede no estar en esa lista.
 *  2. Si no la quiere, una cuenta descartable de testnet: se crea en memoria,
 *     la fondea Friendbot, paga esta comisión y se olvida al cerrar la página.
 *     Nunca se guarda, y no puede hacer nada en nombre del jugador. Es lo mismo
 *     que hace smart-account-kit para fondear una wallet.
 *
 * En mainnet no hay Friendbot: ahí hace falta un relayer propio.
 */

export type Payload = { func: string; auth: string[] };

/** `refused` es una respuesta clara; `silent`, que no se sabe si llegó a mandarla. */
export type RelayResult = { state: "sent"; hash: string } | { state: "refused" | "silent"; detail: string };
export type Relay = (payload: Payload) => Promise<RelayResult>;

/** Una vez que el relayer dijo que no, en esta visita no se le vuelve a preguntar. */
let relayRefused = false;

let disposable: Promise<Keypair> | null = null;

/** La cuenta descartable de esta visita. Se crea la primera vez que hace falta. */
function disposablePayer(): Promise<Keypair> {
  disposable ??= (async () => {
    const pair = Keypair.random();
    await fundWithFriendbot(pair.publicKey());
    return pair;
  })();
  disposable.catch(() => {
    disposable = null;
  });
  return disposable;
}

/** Manda la llamada y devuelve el hash. No espera a que se confirme. */
export async function payAndSend(server: rpc.Server, payload: Payload, relay: Relay | null): Promise<string> {
  if (relay && payload.auth.length > 0 && !relayRefused) {
    const result = await relay(payload);
    if (result.state === "sent") return result.hash;
    // Sin respuesta puede haber salido igual: se sigue con el otro pagador, y si
    // ya había salido, la red rechaza la segunda porque la firma ya se usó.
    if (result.state === "refused") relayRefused = true;
    console.info(`Relayer: ${result.detail}. Paga una cuenta descartable de testnet.`);
  }

  let pair: Keypair;
  try {
    pair = await disposablePayer();
  } catch (e) {
    throw new ArcadeError("nobody_pays", String(e));
  }
  const source = await server.getAccount(pair.publicKey());
  const tx = new TransactionBuilder(source, { fee: FEE, networkPassphrase: stellar.networkPassphrase })
    .addOperation(
      Operation.invokeHostFunction({
        func: xdr.HostFunction.fromXdr(payload.func, "base64"),
        auth: payload.auth.map((entry) => xdr.SorobanAuthorizationEntry.fromXdr(entry, "base64")),
      }),
    )
    .setTimeout(120)
    .build();
  const simulation = await server.simulateTransaction(tx);
  if (!rpc.Api.isSimulationSuccess(simulation)) throw new ArcadeError("failed", simulation.error);
  const ready = rpc.assembleTransaction(tx, simulation).build();
  ready.sign(pair);
  return broadcast(server, ready);
}

/** La comisión de inclusión que se ofrece, en stroops: diez veces la mínima, para no quedar afuera si la red está cargada. */
export const FEE = "1000";

/** Manda una transacción ya firmada. Reintenta si la red pide esperar. */
export async function broadcast(server: rpc.Server, tx: Parameters<rpc.Server["sendTransaction"]>[0]): Promise<string> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const sent = await server.sendTransaction(tx);
    if (sent.status === "PENDING" || sent.status === "DUPLICATE") return sent.hash;
    if (sent.status === "ERROR") throw new ArcadeError("failed", sent.errorResult?.result.type ?? "la red la rechazó");
    await new Promise((resolve) => setTimeout(resolve, 1500 * (attempt + 1)));
  }
  throw new ArcadeError("busy", "TRY_AGAIN_LATER");
}

/** Sólo para los tests: olvida al pagador y lo que dijo el relayer. */
export function forgetPayer() {
  relayRefused = false;
  disposable = null;
}
