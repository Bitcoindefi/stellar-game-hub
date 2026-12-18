import type { NextRequest } from "next/server";
import { isOtherChain } from "@/lib/games/labels";
import { getGame } from "@/lib/games/catalog";
import {
  PROBE_ADDRESS,
  cleanName,
  cleanScore,
  isAddress,
  rankByPoints,
  rankGame,
  type GameTable,
} from "@/lib/rankings/model";
import { scorePostAllowed } from "@/lib/rankings/origin";
import { gamesInScope, parseScope } from "@/lib/rankings/scope";
import { rankingsConfigured, readTable, submitScore } from "@/lib/rankings/store";

/**
 * Rankings del hub.
 *
 *   GET  /api/rankings?juego=<id>      mejores puntajes de un juego
 *   GET  /api/rankings?genero=<género> puntos sumados en los juegos de una categoría
 *   GET  /api/rankings                 ranking general
 *   POST /api/rankings                 anota un puntaje: { gameId, score, address, name }
 *
 * Los puntajes los reporta el navegador del jugador: sirven para una red de
 * prueba, no para repartir premios. La versión verificable es la de la fase 2
 * (un contrato de Soroban). Mientras tanto se valida todo lo que se puede: el
 * juego tiene que usar el SDK, el puntaje tiene que entrar en su tope y la
 * dirección tiene que ser una cuenta de Stellar.
 */

const LIMIT = 100;
const NO_STORE = { "Cache-Control": "no-store" };
/** La CDN guarda cada ranking medio minuto: mil visitas leen el almacenamiento una vez. */
const SHORT_CACHE = { "Cache-Control": "public, max-age=0, s-maxage=30, stale-while-revalidate=120" };

export async function GET(req: NextRequest) {
  const params = new URL(req.url).searchParams;
  const scope = parseScope(params);
  const games = gamesInScope(scope);
  const base = { scope: scope.kind, configured: rankingsConfigured(), games: games.map((g) => g.id) };

  const tables = await Promise.all(games.map((g) => readTable(g.id)));
  if (tables.some((t) => t === null)) return Response.json({ error: "storage" }, { status: 503, headers: NO_STORE });
  const loaded = tables as GameTable[];

  if (scope.kind === "game") {
    // `?sonda=1` muestra también la fila de monitoreo; es lo que lee el chequeo semanal.
    const includeProbe = params.get("sonda") === "1";
    const entries = loaded[0] ? rankGame(loaded[0], { includeProbe }) : [];
    return Response.json(
      { ...base, total: entries.length, entries: entries.slice(0, LIMIT) },
      { headers: includeProbe ? NO_STORE : SHORT_CACHE },
    );
  }

  const entries = rankByPoints(loaded);
  return Response.json({ ...base, total: entries.length, entries: entries.slice(0, LIMIT) }, { headers: SHORT_CACHE });
}

export async function POST(req: NextRequest) {
  // Sólo desde las páginas del propio hub, nunca desde el origen de juegos
  // (ver src/lib/rankings/origin.ts).
  const allowed = scorePostAllowed({
    origin: req.headers.get("origin"),
    host: req.headers.get("host"),
    requestOrigin: new URL(req.url).origin,
  });
  if (!allowed) return Response.json({ error: "origin" }, { status: 403, headers: NO_STORE });

  let body: unknown;
  try {
    const text = await req.text();
    if (text.length > 2_000) throw new Error("too large");
    body = JSON.parse(text);
  } catch {
    return Response.json({ error: "body" }, { status: 400, headers: NO_STORE });
  }
  const input = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;

  const game = typeof input.gameId === "string" ? getGame(input.gameId) : undefined;
  if (!game || !game.sdk || isOtherChain(game)) return Response.json({ error: "game" }, { status: 400, headers: NO_STORE });
  if (!isAddress(input.address)) return Response.json({ error: "address" }, { status: 400, headers: NO_STORE });
  const score = cleanScore(input.score, game.maxScore);
  if (score === null) return Response.json({ error: "score" }, { status: 400, headers: NO_STORE });

  const name = input.address === PROBE_ADDRESS ? "sonda" : cleanName(input.name, input.address);
  const result = await submitScore(game.id, input.address, { name, score, at: Date.now() });
  if (result === "failed") return Response.json({ error: "storage" }, { status: 503, headers: NO_STORE });
  return Response.json({ saved: result === "saved" }, { headers: NO_STORE });
}
