import { beforeEach, describe, expect, it } from "vitest";
import { GET, POST } from "@/app/api/rankings/route";
import { games } from "@/lib/games/catalog";
import { isOtherChain } from "@/lib/games/labels";
import {
  EMPTY_TABLE,
  MAX_PLAYERS,
  PROBE_ADDRESS,
  cleanName,
  cleanScore,
  isAddress,
  mergeScore,
  parseTable,
  rankByPoints,
  rankGame,
  rankPoints,
  type GameTable,
} from "@/lib/rankings/model";
import { gamesInScope, parseScope, rankableGames, rankedGames, rankingGenres, scopeQuery } from "@/lib/rankings/scope";

const addr = (n: number) => `G${"ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"[n % 32]}${String.fromCharCode(65 + (Math.floor(n / 32) % 26))}${"A".repeat(53)}`;
const A = addr(1);
const B = addr(2);
const C = addr(3);

function table(rows: [string, number, number?][]): GameTable {
  let t = EMPTY_TABLE;
  rows.forEach(([player, score, at], i) => {
    t = mergeScore(t, player, { name: `p${i}`, score, at: at ?? i }) ?? t;
  });
  return t;
}

describe("reglas del ranking", () => {
  it("reconoce direcciones de Stellar y nada más", () => {
    expect(isAddress(A)).toBe(true);
    expect(isAddress(`C${"A".repeat(55)}`)).toBe(true);
    expect(isAddress("guest")).toBe(false);
    expect(isAddress(`X${"A".repeat(55)}`)).toBe(false);
    expect(isAddress(`G${"a".repeat(55)}`)).toBe(false);
    expect(isAddress(`G${"A".repeat(54)}`)).toBe(false);
    expect(isAddress(null)).toBe(false);
  });

  it("limpia el nombre y cae a la dirección corta si queda vacío", () => {
    expect(cleanName("  Ana   María  ", A)).toBe("Ana María");
    expect(cleanName("x".repeat(80), A)).toHaveLength(24);
    expect(cleanName("\u0000​\n", A)).toBe(`${A.slice(0, 4)}…${A.slice(-4)}`);
    expect(cleanName(42, A)).toBe(`${A.slice(0, 4)}…${A.slice(-4)}`);
  });

  it("acepta sólo puntajes enteros, no negativos y dentro del tope", () => {
    expect(cleanScore(120.9)).toBe(120);
    expect(cleanScore(0)).toBe(0);
    expect(cleanScore(-1)).toBeNull();
    expect(cleanScore(Number.NaN)).toBeNull();
    expect(cleanScore(Number.POSITIVE_INFINITY)).toBeNull();
    expect(cleanScore("120")).toBeNull();
    expect(cleanScore(501, 500)).toBeNull();
    expect(cleanScore(500, 500)).toBe(500);
  });

  it("guarda sólo la mejor marca de cada jugador", () => {
    const first = mergeScore(EMPTY_TABLE, A, { name: "a", score: 10, at: 1 })!;
    expect(mergeScore(first, A, { name: "a", score: 10, at: 2 })).toBeNull();
    expect(mergeScore(first, A, { name: "a", score: 9, at: 2 })).toBeNull();
    const better = mergeScore(first, A, { name: "a2", score: 11, at: 3 })!;
    expect(better.players[A]).toEqual({ name: "a2", score: 11, at: 3 });
    // La tabla original no se toca.
    expect(first.players[A].score).toBe(10);
  });

  it("con la tabla llena, se cae el de menor puntaje", () => {
    let t = EMPTY_TABLE;
    for (let i = 0; i < MAX_PLAYERS; i++) t = mergeScore(t, addr(i + 10), { name: "x", score: 100 + i, at: i })!;
    expect(Object.keys(t.players)).toHaveLength(MAX_PLAYERS);
    // Uno que no alcanza al último no entra.
    expect(mergeScore(t, addr(5), { name: "bajo", score: 1, at: 9999 })).toBeNull();
    // Uno que sí, desplaza al último.
    const next = mergeScore(t, addr(5), { name: "alto", score: 5000, at: 9999 })!;
    expect(Object.keys(next.players)).toHaveLength(MAX_PLAYERS);
    expect(next.players[addr(5)].score).toBe(5000);
    expect(next.players[addr(10)]).toBeUndefined();
  });

  it("ordena por puntaje y, a igual puntaje, comparte el puesto", () => {
    const ranked = rankGame(table([[A, 50, 5], [B, 80, 1], [C, 50, 2]]));
    expect(ranked.map((e) => [e.player, e.rank])).toEqual([[B, 1], [C, 2], [A, 2]]);
  });

  it("la fila de monitoreo no aparece salvo que se pida", () => {
    const t = table([[A, 10], [PROBE_ADDRESS, 999]]);
    expect(rankGame(t).map((e) => e.player)).toEqual([A]);
    expect(rankGame(t, { includeProbe: true })[0].player).toBe(PROBE_ADDRESS);
    expect(rankByPoints([t]).map((e) => e.player)).toEqual([A]);
  });

  it("descarta lo que no tiene forma de tabla", () => {
    expect(parseTable(null)).toEqual(EMPTY_TABLE);
    expect(parseTable({ players: [] })).toEqual(EMPTY_TABLE);
    const parsed = parseTable({ players: { [A]: { name: "a", score: 5, at: 1 }, guest: { score: 9 }, [B]: { score: -1 }, [C]: "x" } });
    expect(Object.keys(parsed.players)).toEqual([A]);
  });

  it("los puntos bajan con el puesto y nunca llegan a cero", () => {
    expect(rankPoints(1)).toBe(100);
    for (let r = 1; r < 30; r++) expect(rankPoints(r)).toBeGreaterThanOrEqual(rankPoints(r + 1));
    expect(rankPoints(500)).toBeGreaterThan(0);
  });

  it("el ranking por puntos suma los puestos de cada juego", () => {
    const g1 = table([[A, 100], [B, 50]]);
    const g2 = table([[B, 900], [C, 10]]);
    const ranked = rankByPoints([g1, g2]);
    expect(ranked.map((e) => [e.player, e.points, e.games, e.rank])).toEqual([
      [B, rankPoints(2) + rankPoints(1), 2, 1],
      [A, rankPoints(1), 1, 2],
      [C, rankPoints(2), 1, 3],
    ]);
  });
});

describe("alcance de un ranking", () => {
  const parse = (qs: string) => parseScope(new URLSearchParams(qs));

  it("sin parámetros es el general", () => {
    expect(parse("").kind).toBe("all");
    expect(scopeQuery(parse(""))).toBe("");
  });

  it("lee un juego o una categoría y los vuelve a escribir igual", () => {
    for (const g of rankedGames) expect(scopeQuery(parse(`juego=${g.id}`))).toBe(`juego=${g.id}`);
    for (const genre of rankingGenres) expect(parse(scopeQuery({ kind: "genre", genre }))).toEqual({ kind: "genre", genre });
  });

  it("lo que no existe cae al general", () => {
    expect(parse("juego=no-existe").kind).toBe("all");
    expect(parse("genero=NoExiste").kind).toBe("all");
  });

  it("los juegos de otras cadenas no tienen ranking", () => {
    const other = games.find(isOtherChain)!;
    expect(parse(`juego=${other.id}`).kind).toBe("all");
    expect(rankedGames.some(isOtherChain)).toBe(false);
  });

  it("el ranking es del hub: entran juegos de las dos secciones", () => {
    expect(rankedGames.some((g) => !g.chain)).toBe(true);
    expect(rankableGames.some((g) => g.chain?.name === "Stellar")).toBe(true);
  });

  it("hay un ranking por cada categoría y cada juego que no es de otra cadena", () => {
    for (const g of rankableGames) {
      expect(parse(`juego=${g.id}`).kind, g.id).toBe("game");
      for (const genre of g.genres) expect(rankingGenres, g.id).toContain(genre);
    }
  });

  it("sólo suman los juegos que reportan puntajes", () => {
    for (const g of gamesInScope({ kind: "all" })) expect(g.sdk, g.id).toBe(true);
    const silent = rankableGames.find((g) => !g.sdk);
    if (silent) expect(gamesInScope({ kind: "game", game: silent })).toEqual([]);
  });
});

describe("API /api/rankings", () => {
  const origin = "http://localhost";
  const game = rankedGames[0];
  const post = (body: unknown, headers: Record<string, string> = {}) =>
    POST(new Request(`${origin}/api/rankings`, { method: "POST", headers: { origin, ...headers }, body: typeof body === "string" ? body : JSON.stringify(body) }) as never);
  const get = (qs = "") => GET(new Request(`${origin}/api/rankings${qs}`) as never);

  beforeEach(() => {
    // Sin token, la API guarda en memoria: es lo que se prueba acá.
    delete process.env.BLOB_READ_WRITE_TOKEN;
  });

  it("hay al menos un juego conectado al ranking", () => {
    expect(game).toBeDefined();
  });

  it("anota un puntaje y lo devuelve en el ranking del juego, de su categoría y el general", async () => {
    const res = await post({ gameId: game.id, score: 1234.7, address: A, name: "  Ana  " });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ saved: true });

    const board = await (await get(`?juego=${game.id}`)).json();
    expect(board.scope).toBe("game");
    expect(board.entries.find((e: { player: string }) => e.player === A)).toMatchObject({ name: "Ana", score: 1234 });

    for (const qs of [`?genero=${encodeURIComponent(game.genres[0])}`, ""]) {
      const points = await (await get(qs)).json();
      expect(points.entries.find((e: { player: string }) => e.player === A)).toMatchObject({ games: 1 });
    }
  });

  it("un puntaje más bajo no pisa la marca", async () => {
    await post({ gameId: game.id, score: 500, address: B, name: "b" });
    const res = await post({ gameId: game.id, score: 100, address: B, name: "b" });
    expect(await res.json()).toEqual({ saved: false });
  });

  it("rechaza lo que no corresponde", async () => {
    const silent = rankableGames.find((g) => !g.sdk);
    const cases: [unknown, string][] = [
      ["no es json", "body"],
      [{ gameId: "no-existe", score: 1, address: A }, "game"],
      [{ gameId: game.id, score: -5, address: A }, "score"],
      [{ gameId: game.id, score: "9", address: A }, "score"],
      [{ gameId: game.id, score: 1, address: "guest" }, "address"],
      [{ gameId: games.find(isOtherChain)!.id, score: 1, address: A }, "game"],
    ];
    if (silent) cases.push([{ gameId: silent.id, score: 1, address: A }, "game"]);
    for (const [body, error] of cases) {
      const res = await post(body);
      expect(res.status, JSON.stringify(body)).toBe(400);
      expect((await res.json()).error).toBe(error);
    }
  });

  it("rechaza pedidos de otro sitio", async () => {
    const res = await post({ gameId: game.id, score: 1, address: C }, { origin: "https://otro.example" });
    expect(res.status).toBe(403);
  });

  it("la fila de monitoreo se guarda pero no se muestra", async () => {
    expect((await post({ gameId: game.id, score: 77, address: PROBE_ADDRESS, name: "x" })).status).toBe(200);
    const hidden = await (await get(`?juego=${game.id}`)).json();
    expect(hidden.entries.some((e: { player: string }) => e.player === PROBE_ADDRESS)).toBe(false);
    const shown = await (await get(`?juego=${game.id}&sonda=1`)).json();
    expect(shown.entries.find((e: { player: string }) => e.player === PROBE_ADDRESS)).toMatchObject({ name: "sonda", score: 77 });
  });
});
