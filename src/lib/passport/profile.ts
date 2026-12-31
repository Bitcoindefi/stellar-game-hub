/**
 * Leer un perfil de Stellar Passport. Sólo en el servidor: usa la key de
 * organización, que no puede salir de acá.
 *
 * Passport no tiene "Sign in with Passport" para otros sitios: su API sólo lee
 * perfiles de builder. Por eso el perfil se devuelve únicamente si su
 * `stellar_address` es la cuenta del jugador. La dirección del perfil nunca se
 * manda al navegador, así que un builder con la wallet oculta no la expone, y
 * del perfil sólo salen los campos que el builder no marcó como ocultos.
 */

const base = () => process.env.STELLAR_PASSPORT_API_URL ?? "https://demo.stellarpassport.xyz/api/v1";
const GITHUB_USERNAME = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;
const STELLAR_ADDRESS = /^[GC][A-Z2-7]{55}$/;

/** La key de organización, o null si este hub no tiene Passport habilitado. */
export const passportKey = () => process.env.STELLAR_PASSPORT_API_KEY || null;

export type PassportProfile = {
  githubUsername: string;
  displayName: string | null;
  avatarUrl: string | null;
  roleTitle: string | null;
  scfTier: string | null;
  bio: string | null;
  projects: number | null;
};

export type PassportAnswer =
  | { verified: true; profile: PassportProfile }
  | { verified: false; reason: "address_mismatch" | "no_address" }
  | { error: string; status?: number };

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

export const passportJson = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** Busca el perfil y lo compara con la cuenta. `status` es el de la respuesta HTTP del hub. */
export async function matchPassport(key: string, username: string, address: string): Promise<{ status: number; body: PassportAnswer }> {
  const answer = (body: PassportAnswer, status = 200) => ({ status, body });
  if (!GITHUB_USERNAME.test(username)) return answer({ error: "invalid_username" }, 400);
  if (!STELLAR_ADDRESS.test(address)) return answer({ error: "invalid_address" }, 400);

  let res: Response;
  try {
    res = await fetch(`${base()}/profiles/${encodeURIComponent(username)}`, {
      headers: { Authorization: `Bearer ${key}` },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    return answer({ error: "passport_unreachable" }, 502);
  }
  if (res.status === 404) return answer({ error: "not_found" }, 404);
  if (!res.ok) return answer({ error: "passport_error", status: res.status }, 502);

  const data = (await res.json().catch(() => null)) as { builder?: Builder } | null;
  if (!data) return answer({ error: "passport_error" }, 502);
  const b = data.builder;
  if (!b) return answer({ error: "not_found" }, 404);

  // Sin coincidencia no se devuelve nada del perfil: si no, esto serviría para
  // leer perfiles de Passport ajenos con la key del hub.
  if (!b.stellar_address) return answer({ verified: false, reason: "no_address" });
  if (b.stellar_address !== address) return answer({ verified: false, reason: "address_mismatch" });

  const shown = (field: string) => b.visibility?.[field] !== false;
  return answer({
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
