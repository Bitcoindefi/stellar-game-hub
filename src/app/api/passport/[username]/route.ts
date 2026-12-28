import type { NextRequest } from "next/server";
import { matchPassport, passportJson, passportKey } from "@/lib/passport/profile";

/**
 * Vincular un perfil de Stellar Passport a la cuenta con la que el jugador ya
 * entró: compara la dirección del perfil con la suya (ver lib/passport/profile).
 */
export async function GET(req: NextRequest, ctx: RouteContext<"/api/passport/[username]">) {
  const key = passportKey();
  if (!key) return passportJson({ error: "not_configured" }, 503);
  const { username } = await ctx.params;
  const { status, body } = await matchPassport(key, username, req.nextUrl.searchParams.get("address") ?? "");
  return passportJson(body, status);
}
