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

/** La comisión de inclusión que se ofrece, en stroops: diez veces la mínima, para no quedar afuera si la red está cargada. */
export const FEE = "1000";

/**
 * Lo más que se acepta pagar por una transacción, en stroops: 2 XLM. El costo lo
 * dice el servidor que simula, así que sin un tope podría poner cualquier número
 * en lo que firma la wallet. Una partida cuesta entre 0,03 y 0,07 XLM en testnet,
 * y 0,76 con los precios más altos (contracts/README.md): el tope deja margen
 * para que la red se encarezca y sigue siendo poco.
 */
export const MAX_FEE = 20_000_000;

/** Una transacción simulada, armada y con su costo dentro del tope. */
export function assembled(...[tx, simulation]: Parameters<typeof rpc.assembleTransaction>) {
  const ready = rpc.assembleTransaction(tx, simulation).build();
  if (!(Number(ready.fee) <= MAX_FEE)) throw new ArcadeError("fee_too_high", `${ready.fee} stroops`);
  return ready;
}

/** Una vez que el relayer dijo que no, en esta visita no se le vuelve a preguntar. */
let relayRefused = false;

/** El relayer dio una transacción que la red no conoce: la próxima paga otro. */
export function distrustRelay() {
  relayRefused = true;
}

let disposable: Promise<Keypair> | null = null;

/** La cuenta descartable de esta visita. Se crea la primera vez que hace falta. */
function disposablePayer(server: rpc.Server): Promise<Keypair> {
  const mine = (disposable ??= (async () => {
    const pair = Keypair.random();
    await fundWithFriendbot(pair.publicKey());
    // Que Friendbot conteste no alcanza: tiene que existir en la red. El RPC puede tardar un ledger en verla.
    for (let attempt = 0; ; attempt++) {
      try {
        await server.getAccount(pair.publicKey());
        return pair;
      } catch (e) {
        if (attempt === 4) throw e;
        await sleep(1500);
      }
    }
  })());
  // Una que no quedó fondeada se olvida: el próximo intento arranca con otra.
  mine.catch(() => {
    if (disposable === mine) disposable = null;
  });
  return mine;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * La cola de la cuenta descartable. Cada transacción lleva el número de
 * secuencia que sigue al de la anterior, así que la segunda se arma recién
 * cuando la primera entró a la red; si no, las dos llevarían el mismo.
 */
let line: Promise<unknown> = Promise.resolve();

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

  const before = line;
  let next: () => void = () => {};
  line = new Promise<void>((resolve) => {
    next = resolve;
  });
  try {
    await before;
    const hash = await payWithDisposable(server, payload);
    void server
      .pollTransaction(hash, { attempts: 20, sleepStrategy: () => 1500 })
      .catch(() => {})
      .finally(next);
    return hash;
  } catch (e) {
    next();
    throw e;
  }
}

async function payWithDisposable(server: rpc.Server, payload: Payload): Promise<string> {
  let pair: Keypair;
  try {
    pair = await disposablePayer(server);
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
  const ready = assembled(tx, simulation);
  ready.sign(pair);
  return broadcast(server, ready);
}

/** Manda una transacción ya firmada. Reintenta si la red pide esperar. */
export async function broadcast(server: rpc.Server, tx: Parameters<rpc.Server["sendTransaction"]>[0]): Promise<string> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const sent = await server.sendTransaction(tx);
    if (sent.status === "PENDING" || sent.status === "DUPLICATE") return sent.hash;
    if (sent.status === "ERROR") throw new ArcadeError("failed", sent.errorResult?.result.type ?? "la red la rechazó");
    await sleep(1500 * (attempt + 1));
  }
  throw new ArcadeError("busy", "TRY_AGAIN_LATER");
}

/** Sólo para los tests: olvida al pagador y lo que dijo el relayer. */
export function forgetPayer() {
  relayRefused = false;
  disposable = null;
  line = Promise.resolve();
}
