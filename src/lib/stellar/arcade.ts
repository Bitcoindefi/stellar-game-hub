import addresses from "./arcade.testnet.json";
import { stellar } from "./config";

/**
 * El contrato `arcade`, visto desde el hub: tableros del día, tabla,
 * repeticiones, perfiles y el envío de una partida. Qué hace cada función está
 * en docs/verified-runs.md.
 *
 * Todo se lee sin firmar nada. Lo único que pide la firma del jugador es
 * `prepare(...).send()`, y antes de pedirla se comprueba que autorice sólo ese
 * envío (ver arcade-auth.ts).
 *
 * Las direcciones salen de arcade.testnet.json. Mientras estén en null, la
 * función entera está apagada: `getArcade()` devuelve null y la interfaz lo dice.
 */

/** Una fila de la tabla del día. */
export type Row = { player: string; score: number; count: number };
/** La mejor partida de un jugador en un día. `moves` va en base64url, como la espera el juego. */
export type Run = { score: number; count: number; moves: string; over: boolean };
export type Profile = { best: number; runs: number; streak: number; lastDay: number; badges: number };
/** Lo que calculó el contrato para una partida. */
export type Verified = { score: number; bestToday: boolean; streak: number; newBadges: number };

/** Una partida lista para mandar. `score` es el que calculó el hub al volver a jugarla. */
export type Submission = { rules: string; day: number; moves: string; count: number; score: number };

/** Con qué firma el jugador. Son las sesiones del hub (ver AuthProvider). */
export type Signer = { kind: "passkey" | "wallet" | "cosmos"; address: string };

export type Receipt = Verified & {
  /** null si la partida quedó registrada pero no se supo con qué transacción. */
  hash: string | null;
};

/** `signing`: esperando la firma. `replaying`: la partida ya salió y la está jugando el contrato. */
export type SendStage = { stage: "signing" } | { stage: "replaying"; hash?: string };

/** Un envío ya simulado y revisado: el contrato lo acepta y la firma pide sólo eso. */
export type Prepared = {
  /** Lo que calculó el contrato al simular. */
  expected: Verified;
  send(onStage: (stage: SendStage) => void): Promise<Receipt>;
};

/**
 * Qué pasó con una partida que ya se había mandado. `rejected`: la red la
 * procesó y no quedó. `missing`: ni la red ni el contrato la conocen. `unknown`:
 * no se les pudo preguntar.
 */
export type Settled = { state: "verified"; receipt: Receipt } | { state: "rejected" | "missing" | "unknown" };

/**
 * Pasado este tiempo, un envío que no entró a la red ya no puede entrar: la
 * transacción de una wallet vence a los 5 minutos, y la firma de una passkey a
 * los 100 ledgers, entre 8 y 10. El resto es margen.
 */
export const SEND_EXPIRES_MS = 15 * 60_000;

export interface Arcade {
  /** La dirección del contrato. Las partidas guardadas en el dispositivo quedan atadas a ella. */
  readonly id: string;
  /** El contrato de reglas de un juego, o null si no tiene. */
  rulesOf(gameId: string): string | null;
  /** El día de la red. */
  day(): Promise<number>;
  /**
   * La semilla del tablero de ese jugador, en hexadecimal. null si nadie abrió el
   * día, y también en el mismo ledger en que se abre: hay que esperar al siguiente.
   */
  boardSeed(rules: string, day: number, player: string): Promise<string | null>;
  /**
   * Abre el día: el contrato sortea la semilla. No necesita a ningún jugador, así
   * que lo paga una cuenta descartable y nadie firma. Con `payer`, una wallet
   * común, lo paga y lo firma ella. No devuelve la semilla: se lee con
   * `boardSeed` a partir del ledger siguiente (ver `dealBoard`).
   */
  openDay(payer?: Signer): Promise<void>;
  /** Las mejores 20 partidas del día, de mayor a menor. */
  top(rules: string, day: number): Promise<Row[]>;
  run(rules: string, day: number, player: string): Promise<Run | null>;
  profile(rules: string, player: string): Promise<Profile | null>;
  /** Simula el envío y revisa lo que se va a firmar. No firma ni gasta nada. */
  prepare(signer: Signer, submission: Submission): Promise<Prepared>;
  /**
   * Busca una partida que se mandó antes y de la que no se supo el resultado.
   * `wait` espera a que la red la procese; sin eso, pregunta una sola vez.
   */
  settle(player: string, submission: Submission, sent: { hash: string | null; wait: boolean }): Promise<Settled>;
}

/** Por qué no salió algo. El texto que ve el jugador está en `daily.errors` del diccionario. */
export const ARCADE_ERRORS = [
  "auth_unexpected",
  "busy",
  "cancelled",
  "day_closed",
  "day_not_open",
  "failed",
  "fee_too_high",
  "illegal",
  "network",
  "no_account",
  "nobody_pays",
  "score_mismatch",
  "session",
  "unconfirmed",
  "wallet_changed",
] as const;

export type ArcadeErrorCode = (typeof ARCADE_ERRORS)[number];

export class ArcadeError extends Error {
  constructor(
    public readonly code: ArcadeErrorCode,
    /** El texto técnico, para la consola. Nunca se le muestra al jugador. */
    detail?: string,
    /** La transacción, si llegó a salir. */
    public readonly hash: string | null = null,
  ) {
    super(detail ? `${code}: ${detail}` : code);
    this.name = "ArcadeError";
  }
}

export type ArcadeAddresses = { arcade: string | null; rules: Record<string, string | null> };

const isContract = (value: unknown): value is string => typeof value === "string" && /^C[A-Z2-7]{55}$/.test(value);

/**
 * Las direcciones, o null si la función está apagada. Un valor que no es la
 * dirección de un contrato cuenta como vacío: mejor apagada que a medias.
 */
export function readAddresses(raw: { network?: unknown; arcade?: unknown; rules?: Record<string, unknown> }): { arcade: string; rules: Record<string, string> } | null {
  if (raw.network !== stellar.network || !isContract(raw.arcade)) return null;
  const rules = Object.fromEntries(Object.entries(raw.rules ?? {}).filter((entry): entry is [string, string] => isContract(entry[1])));
  return Object.keys(rules).length > 0 ? { arcade: raw.arcade, rules } : null;
}

export const ARCADE_ADDRESSES = readAddresses(addresses);

/**
 * El arcade falso, en memoria, para desarrollar y probar sin contrato. Las dos
 * condiciones se resuelven al compilar: en un build de producción la primera
 * es `false`, así que el módulo ni siquiera entra al bundle, digan lo que digan
 * las variables. Lo comprueban tests/arcade-fake.test.ts y, sobre el build ya
 * hecho, scripts/check-fake-arcade.ts.
 */
export const FAKE_ARCADE = process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_SGH_FAKE_ARCADE === "1";

/** true si hay un contrato con el que hablar (o el falso, en desarrollo). */
export const ARCADE_ON = FAKE_ARCADE || ARCADE_ADDRESSES !== null;

let client: Promise<Arcade> | null = null;

/** El cliente, cargado a demanda: trae el SDK de Stellar, que pesa. null si está apagado. */
export function getArcade(): Promise<Arcade> | null {
  if (process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_SGH_FAKE_ARCADE === "1") {
    client ??= import("./arcade-fake").then((m) => m.fakeArcade());
    return client;
  }
  if (!ARCADE_ADDRESSES) return null;
  client ??= import("./arcade-chain").then((m) => m.chainArcade(ARCADE_ADDRESSES));
  // Si falló la descarga del módulo, el próximo intento vuelve a pedirlo.
  client.catch(() => {
    client = null;
  });
  return client;
}

export function explorerTxUrl(hash: string) {
  return `${stellar.explorerUrl}/tx/${hash}`;
}
