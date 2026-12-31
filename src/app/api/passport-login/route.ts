import type { NextRequest } from "next/server";
import { buildChallenge, canSignIn, signerOf } from "@/lib/passport/challenge";
import { matchPassport, passportJson, passportKey } from "@/lib/passport/profile";

/**
 * Entrar con el perfil de Stellar Passport.
 *
 *  1. GET ?address=G...: el desafío que esa cuenta tiene que firmar.
 *  2. POST { username, tx }: el desafío firmado. La cuenta sale de la firma, no
 *     del pedido, y tiene que ser la que figura en el perfil de Passport.
 *
 * Saber el usuario o la dirección de alguien no alcanza para nada.
 */

/** Un desafío firmado pesa menos de 1 KB. */
const MAX_BODY = 8_192;

export function GET(req: NextRequest) {
  const key = passportKey();
  if (!key) return passportJson({ error: "not_configured" }, 503);
  const address = req.nextUrl.searchParams.get("address");
  if (!canSignIn(address)) return passportJson({ error: "invalid_address" }, 400);
  return passportJson({ tx: buildChallenge(key, address) });
}

export async function POST(req: NextRequest) {
  const key = passportKey();
  if (!key) return passportJson({ error: "not_configured" }, 503);

  const text = await req.text();
  if (text.length > MAX_BODY) return passportJson({ error: "bad_request" }, 413);
  let body: { username?: unknown; tx?: unknown } | null = null;
  try {
    body = JSON.parse(text);
  } catch {
    // Cae en el control de abajo.
  }
  if (typeof body?.username !== "string" || typeof body.tx !== "string") return passportJson({ error: "bad_request" }, 400);

  const address = signerOf(key, body.tx);
  if (!address) return passportJson({ error: "bad_signature" }, 401);

  const answer = await matchPassport(key, body.username.trim(), address);
  return passportJson("verified" in answer.body && answer.body.verified ? { ...answer.body, address } : answer.body, answer.status);
}
