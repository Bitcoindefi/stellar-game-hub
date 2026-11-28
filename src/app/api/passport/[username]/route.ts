import type { NextRequest } from "next/server";

/**
 * Vincular un perfil de Stellar Passport.
 *
 * Passport no tiene "Sign in with Passport" para terceros: su API sólo lee
 * perfiles de builder, con una key de organización que no puede salir del
 * servidor. Este endpoint la usa para traer el perfil y comparar su
 * `stellar_address` con la cuenta con la que el jugador entró al hub.
 *
 * La comparación se hace acá: la dirección del perfil nunca se devuelve al
 * navegador, así que un builder con la wallet oculta no la expone. Del perfil
 * sólo salen los campos que el builder no marcó como ocultos.
 */

const BASE = process.env.STELLAR_PASSPORT_API_URL ?? "https://demo.stellarpassport.xyz/api/v1";
const GITHUB_USERNAME = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;
const STELLAR_ADDRESS = /^[GC][A-Z2-7]{55}$/;

type Builder = {
  github_username?: string;
  display_name?: string | null;
  avatar_url?: string | null;
  role_title?: string | null;
  bio?: string | null;
  scf_tier?: string | null;
  stellar_address?: string | null;
  projects?: unknown[];
  visibility?: Record<string, unknown>;
};

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function GET(req: NextRequest, ctx: RouteContext<"/api/passport/[username]">) {
  const key = process.env.STELLAR_PASSPORT_API_KEY;
  if (!key) return json({ error: "not_configured" }, 503);

  const { username } = await ctx.params;
  const address = req.nextUrl.searchParams.get("address") ?? "";
  if (!GITHUB_USERNAME.test(username)) return json({ error: "invalid_username" }, 400);
  if (!STELLAR_ADDRESS.test(address)) return json({ error: "invalid_address" }, 400);

  let res: Response;
  try {
    res = await fetch(`${BASE}/profiles/${encodeURIComponent(username)}`, {
      headers: { Authorization: `Bearer ${key}` },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    return json({ error: "passport_unreachable" }, 502);
  }
  if (res.status === 404) return json({ error: "not_found" }, 404);
  if (!res.ok) return json({ error: "passport_error", status: res.status }, 502);

  const data = (await res.json()) as { builder?: Builder };
  const b = data.builder;
  if (!b) return json({ error: "not_found" }, 404);

  const shown = (field: string) => b.visibility?.[field] !== false;
  const verified = Boolean(b.stellar_address) && b.stellar_address === address;

  // Sin verificación no se devuelve nada del perfil: si no, este endpoint
  // serviría para leer perfiles de Passport ajenos con la key del hub.
  if (!verified) {
    return json({ verified: false, reason: b.stellar_address ? "address_mismatch" : "no_address" });
  }

  return json({
    verified: true,
    profile: {
      githubUsername: b.github_username ?? username,
      displayName: b.display_name ?? null,
      avatarUrl: b.avatar_url ?? null,
      roleTitle: b.role_title ?? null,
      scfTier: b.scf_tier ?? null,
      bio: shown("bio") ? (b.bio ?? null) : null,
      projects: shown("projects") && Array.isArray(b.projects) ? b.projects.length : null,
    },
  });
}
