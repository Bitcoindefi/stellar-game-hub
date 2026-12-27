import { rateLimit } from "@/lib/daily/limit";
import { scorePostAllowed } from "@/lib/rankings/origin";
import { STUDIO_ON } from "@/lib/stellar/studio";
import { StudioError, type StudioErrorCode } from "@/lib/studio/registry";
import { reportGame, requestUpload, retireGame, servedGames, studioStatus, submitPack, type ServiceDeps } from "@/lib/studio/service";
import { confirmedTx, signedRelease } from "@/lib/studio/signed";
import { currentRegistry, newSalt, refreshRegistry, studioStore } from "@/lib/studio/store";

/**
 * Los juegos de la comunidad (qué hace cada uno, en src/lib/studio/service.ts):
 *
 *   POST /api/studio/upload  { meta, key, bytes }  -> permiso para subir el paquete
 *   POST /api/studio/submit  { slug, key, tx }     -> lo revisa y lo pone en espera
 *   POST /api/studio/status  { author, keys }      -> mis juegos
 *   POST /api/studio/retire  { slug }              -> lo saca, si está retirado en el contrato
 *   POST /api/studio/report  { slug, reason }      -> denuncia
 *   GET  /api/studio/games                         -> qué versión sirve el hub de cada juego
 *
 * Los archivos no pasan por acá: van directo del navegador del autor a Blob.
 */

/*
 * Leer Blob directo cuenta para el plan gratuito, así que cada instancia lo hace
 * hasta treinta veces seguidas y después una por minuto. Alcanza de sobra para
 * la gente; a un pedido en bucle lo frena. Mirar el estado nunca se frena:
 * pasado el tope sale de la memoria, con unos minutos de atraso. Y con la
 * recepción cerrada, casi todo se contesta sin leer nada (service.ts, `known`).
 */
const freshRead = rateLimit(30, 60_000);

const NO_STORE = { "Cache-Control": "no-store" };
const BODY_CHARS = 40_000;

const STATUS: Partial<Record<StudioErrorCode, number>> = {
  off: 404,
  closed: 503,
  not_signed: 403,
  wrong_key: 403,
  retired: 409,
  changed: 409,
  name_taken: 409,
  too_big: 413,
  not_found: 404,
  missing_pack: 409,
  queue_full: 429,
  hub_full: 429,
  author_limit: 429,
  month_limit: 429,
  busy: 429,
  storage: 503,
  network: 502,
};

const actions = { upload: requestUpload, submit: submitPack, status: studioStatus, retire: retireGame, report: reportGame } as const;

function refuse(error: StudioErrorCode, detail?: string) {
  return Response.json({ error, ...(detail ? { detail } : {}) }, { status: STATUS[error] ?? 400, headers: NO_STORE });
}

async function deps(): Promise<ServiceDeps> {
  const store = STUDIO_ON ? await studioStore() : null;
  if (!store) throw new StudioError("off");
  return {
    store,
    release: signedRelease,
    confirmTx: confirmedTx,
    now: () => new Date(),
    salt: newSalt,
    known: currentRegistry,
    peek: () => {
      if (freshRead()) refreshRegistry();
      return currentRegistry();
    },
  };
}

function failure(e: unknown) {
  if (e instanceof StudioError) return refuse(e.code, e.code === "bad_request" ? e.message.slice(e.code.length + 2) : undefined);
  console.error("[studio]", e);
  return refuse("storage");
}

export async function POST(request: Request, { params }: RouteContext<"/api/studio/[action]">) {
  // Sólo desde las páginas del hub, nunca desde el origen de juegos.
  const allowed = scorePostAllowed({ origin: request.headers.get("origin"), host: request.headers.get("host"), requestOrigin: new URL(request.url).origin });
  if (!allowed) return Response.json({ error: "origin" }, { status: 403, headers: NO_STORE });
  const { action } = await params;
  if (!Object.hasOwn(actions, action)) return refuse("not_found");
  try {
    const text = await request.text();
    if (text.length > BODY_CHARS) return refuse("bad_request");
    const body: unknown = JSON.parse(text);
    if (!body || typeof body !== "object" || Array.isArray(body)) return refuse("bad_request");
    if (action !== "status" && !freshRead()) return refuse("busy");
    const result = await actions[action as keyof typeof actions](body as Record<string, unknown>, await deps());
    if (action !== "status") refreshRegistry();
    return Response.json(result, { headers: NO_STORE });
  } catch (e) {
    return e instanceof SyntaxError ? refuse("bad_request") : failure(e);
  }
}

export async function GET(_request: Request, { params }: RouteContext<"/api/studio/[action]">) {
  if ((await params).action !== "games") return refuse("not_found");
  try {
    return Response.json({ games: await servedGames({ ...(await deps()), peek: currentRegistry }) }, { headers: { "Cache-Control": "public, max-age=0, s-maxage=60, stale-while-revalidate=300" } });
  } catch (e) {
    return failure(e);
  }
}
