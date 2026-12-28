import { createHmac } from "node:crypto";
import { Keypair, StrKey, WebAuth } from "@stellar/stellar-sdk";
import { SITE_URL } from "@/lib/site";
import { stellar } from "@/lib/stellar/config";

/**
 * Probar que alguien maneja una cuenta de Stellar, con el desafío de SEP-10: el
 * servidor arma una transacción que la red nunca aceptaría (número de secuencia
 * 0), la wallet la firma y el servidor comprueba la firma. No mueve fondos ni se
 * manda a ningún lado. Se firma una transacción y no un mensaje porque varias
 * wallets del kit (Albedo, Ledger, Trezor, Rabet) no firman mensajes.
 *
 * El servidor no guarda nada: reconoce sus propios desafíos por su firma, que
 * sale de la key de Passport. Un desafío vale cinco minutos.
 *
 * Se comprueba la clave de la propia cuenta. Una cuenta que delegó la firma en
 * otras claves no puede entrar por acá.
 */

const DOMAIN = new URL(SITE_URL).host;
const SECONDS = 300;

const serverKeys = (key: string) =>
  Keypair.fromRawEd25519Seed(new Uint8Array(createHmac("sha256", key).update("stellar-game-hub/passport-login/v1").digest()));

/** Sólo cuentas clásicas: una smart account (C...) no firma transacciones. */
export const canSignIn = (address: unknown): address is string => typeof address === "string" && StrKey.isValidEd25519PublicKey(address);

export function buildChallenge(key: string, address: string): string {
  return WebAuth.buildChallengeTx(serverKeys(key), address, DOMAIN, SECONDS, stellar.networkPassphrase, DOMAIN);
}

/** La cuenta que firmó este desafío, o null si no es nuestro, venció o le falta la firma. */
export function signerOf(key: string, signedTx: string): string | null {
  const server = serverKeys(key).publicKey();
  try {
    const { clientAccountID } = WebAuth.readChallengeTx(signedTx, server, stellar.networkPassphrase, DOMAIN, DOMAIN);
    WebAuth.verifyChallengeTxSigners(signedTx, server, stellar.networkPassphrase, [clientAccountID], DOMAIN, DOMAIN);
    return clientAccountID;
  } catch {
    return null;
  }
}
