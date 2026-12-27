import { Address, type xdr } from "@stellar/stellar-sdk";
import { ArcadeError } from "./arcade";

/**
 * Qué se le hace firmar al jugador. La simulación dice qué autorizaciones hacen
 * falta, pero la contesta un servidor: antes de pedir la huella se compara, byte
 * a byte, con lo único que el jugador quiso hacer.
 *
 * Hay dos formas, según la cuenta:
 *  - wallet común (G...): paga su propia comisión y firma la transacción, que
 *    llama a `arcade.submit(...)`.
 *  - passkey (C...): firma `execute(arcade, "submit", [...])` de su propia
 *    cuenta. Es la única llamada que acepta el relayer público (ver payer.ts), y
 *    como la cuenta queda como quien llama, el contrato no pide otra firma.
 *
 * En las dos tiene que haber una sola autorización, de esa cuenta, para esa
 * llamada con esos argumentos, y sin ninguna llamada adentro.
 */
export function assertOnlyThisCall(
  entries: readonly xdr.SorobanAuthorizationEntry[],
  account: string,
  call: xdr.InvokeContractArgs,
  signedBy: "transaction" | "entry",
): void {
  const refuse = (detail: string): never => {
    throw new ArcadeError("auth_unexpected", detail);
  };
  if (entries.length !== 1) refuse(`${entries.length} autorizaciones`);
  const [entry] = entries;

  const { credentials, rootInvocation } = entry;
  if (signedBy === "transaction") {
    if (credentials.type !== "sorobanCredentialsSourceAccount") refuse(`credencial ${credentials.type}`);
  } else {
    const address =
      credentials.type === "sorobanCredentialsAddress"
        ? credentials.address.address
        : credentials.type === "sorobanCredentialsAddressV2"
          ? credentials.addressV2.address
          : refuse(`credencial ${credentials.type}`);
    if (Address.fromScAddress(address).toString() !== account) refuse("la autorización es de otra cuenta");
  }

  const root = rootInvocation.function;
  if (root.type !== "sorobanAuthorizedFunctionTypeContractFn") return refuse(`autoriza ${root.type}`);
  if (root.contractFn.toXdr("base64") !== call.toXdr("base64")) refuse("autoriza otra llamada");
  if (rootInvocation.subInvocations.length > 0) refuse("autoriza llamadas adentro");
}
