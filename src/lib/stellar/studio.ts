import { ORIGINS } from "@/lib/games/frame-policy";
import addresses from "./arcade.testnet.json";
import { stellar } from "./config";
import type { Signer } from "./arcade";

/**
 * El contrato `studio`, visto desde el hub: quién publicó qué build, con qué
 * nombre y cuándo (docs/studio.md). La firma del autor reemplaza a un usuario y
 * una contraseña: el hub sólo acepta un paquete si su huella está firmada acá.
 *
 * La función entera está apagada mientras la dirección esté en null, y también
 * si no hay un origen de juegos separado: sin él, el código de un desconocido
 * correría en el dominio del hub.
 */

export type Release = {
  slug: string;
  author: string;
  /** Huellas SHA-256 en hexadecimal: la del build y la de la ficha. */
  build: string;
  meta: string;
  version: number;
  ledger: number;
  retired: boolean;
};

export type StudioAction = { fn: "publish"; slug: string; build: string; meta: string } | { fn: "retire"; slug: string };

/** Un envío ya simulado y revisado: la firma pide sólo eso. */
export type PreparedAction = {
  /** Pide la firma, lo manda y espera a que la red lo confirme. */
  send(onSigned: () => void): Promise<{ hash: string }>;
};

export interface Studio {
  readonly id: string;
  release(slug: string): Promise<Release | null>;
  /** Todos los juegos de un autor, también los retirados. */
  releasesOf(author: string): Promise<Release[]>;
  prepare(signer: Signer, action: StudioAction): Promise<PreparedAction>;
}

const isContract = (value: unknown): value is string => typeof value === "string" && /^C[A-Z2-7]{55}$/.test(value);

export function readStudioAddress(raw: { network?: unknown; studio?: unknown }): string | null {
  return raw.network === stellar.network && isContract(raw.studio) ? raw.studio : null;
}

export const STUDIO_ADDRESS = readStudioAddress(addresses);

/**
 * El estudio simulado: mismo interruptor y mismo cartel que el arcade falso (ver
 * `FAKE_ARCADE` en arcade.ts), y las mismas garantías. Las dos condiciones se
 * resuelven al compilar, así que un build de producción no lo tiene, digan lo
 * que digan las variables.
 */
export const FAKE_STUDIO = process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_SGH_FAKE_ARCADE === "1";

export const STUDIO_ON = FAKE_STUDIO || (STUDIO_ADDRESS !== null && Boolean(ORIGINS.gamesOrigin));

let client: Promise<Studio> | null = null;

/** El cliente, cargado a demanda: trae el SDK de Stellar, que pesa. null si está apagado. */
export function getStudio(): Promise<Studio> | null {
  if (process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_SGH_FAKE_ARCADE === "1") {
    client ??= import("./studio-fake").then((m) => m.fakeStudio());
    return client;
  }
  if (!STUDIO_ON || !STUDIO_ADDRESS) return null;
  client ??= import("./studio-chain").then((m) => m.chainStudio(STUDIO_ADDRESS));
  client.catch(() => {
    client = null;
  });
  return client;
}

export function explorerContractUrl(contract: string) {
  return `${stellar.explorerUrl}/contract/${contract}`;
}
