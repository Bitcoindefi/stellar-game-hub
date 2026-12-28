import { dayOf } from "@/lib/daily/days";
import { movesToText, replayRun } from "@/lib/daily/moves";
import * as engine from "@/lib/replay/engine-2048";
import * as lights from "@/lib/replay/engine-lights-out";
import { ArcadeError, type Arcade, type ArcadeErrorCode, type Profile, type Receipt, type Row, type Run, type Submission, type Verified } from "./arcade";

/**
 * Un arcade de mentira, en memoria, para ver todos los estados sin contrato ni
 * red. Juega las partidas con el mismo motor y sigue las reglas de
 * docs/verified-runs.md, pero no hay firma ni transacción, y al recargar se
 * olvida de todo.
 *
 * Existe sólo en desarrollo: ver `FAKE_ARCADE` en arcade.ts. El texto de abajo
 * es la marca que busca scripts/check-fake-arcade.ts en el build de producción.
 */
export const FAKE_MARK = "SGH_ARCADE_FALSO";

/** Con localStorage["sgh:arcade-falso"] se elige qué sale mal. */
export const FAKE_SCENARIO_KEY = "sgh:arcade-falso";

type Scenario = ArcadeErrorCode | "ok" | "slow" | "unopened" | "unopened-wallet" | "empty" | "offline";

/** Las "reglas" de un juego llevan su id: es lo único que hace falta para volver a jugarlo. */
const RULES = "CFALSO:";
const gameOf = (rules: string) => (rules.startsWith(RULES) ? rules.slice(RULES.length) : "2048");
const PLAYERS = 14;
const LEDGER_MS = 5000;

function scenario(): Scenario {
  try {
    return (window.localStorage.getItem(FAKE_SCENARIO_KEY) as Scenario | null) ?? "ok";
  } catch {
    return "ok";
  }
}

/** 32 bytes en hexadecimal a partir de un texto. No es criptografía: alcanza para repartir tableros distintos. */
function seedOf(text: string): string {
  let out = "";
  for (let part = 0; part < 8; part++) {
    let h = 0x811c9dc5 ^ (part * 0x9e3779b1);
    for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193);
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
    out += ((h ^ (h >>> 13)) >>> 0).toString(16).padStart(8, "0");
  }
  return out;
}

/** Una partida de un jugador inventado: empuja hacia una esquina hasta trabarse. */
export function autoplay(seed: string, limit: number): Omit<Run, "over"> & { over: boolean } {
  const game = engine.create(seed);
  const moves: number[] = [];
  while (moves.length < limit && !game.over) {
    const order = moves.length % 7 === 0 ? [3, 2, 1, 0] : [2, 3, 1, 0];
    const next = order.find((direction) => engine.move(game, direction));
    if (next === undefined) break;
    moves.push(next);
  }
  return { score: game.score, count: moves.length, moves: movesToText(engine.encodeMoves(moves)), over: game.over };
}

/** Apagón, jugado con la solución más corta y `wasted` toques dobles al principio, que no cambian nada. */
export function autoplayLights(seed: string, wasted: number): Omit<Run, "over"> & { over: boolean } {
  const { solution } = lights.create(seed);
  const cells = Array.from({ length: lights.CELLS }, (_, cell) => cell);
  const wrong = cells.filter((cell) => !((solution >> cell) & 1)).slice(0, wasted);
  const moves = [...wrong.flatMap((cell) => [cell, cell]), ...cells.filter((cell) => (solution >> cell) & 1)];
  const { score, count, over } = lights.replay(seed, Uint8Array.from(moves), moves.length);
  return { score, count, moves: movesToText(Uint8Array.from(moves)), over };
}

/** Una dirección con la forma de una de Stellar, que no es de nadie. */
const fakeAddress = (n: number) => {
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const seed = seedOf(`jugador ${n}`);
  return `G${Array.from({ length: 55 }, (_, i) => letters[(parseInt(seed[i % 64], 16) * 2 + i * n) % 32]).join("")}`;
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function fakeArcade(): Arcade {
  const opened = new Set<number>();
  /** Las tablas que ya tienen a los jugadores inventados. */
  const filled = new Set<string>();
  /** Desde cuándo se pueden leer los tableros de un día que se abrió recién: el contrato espera al ledger siguiente. */
  const readableAt = new Map<number, number>();
  const sameLedger = (day: number) => Date.now() < (readableAt.get(day) ?? 0);
  const runs = new Map<string, Run>();
  const profiles = new Map<string, Profile>();
  const table = (rules: string, day: number) => `${rules}|${day}|`;
  const key = (rules: string, day: number, player: string) => `${table(rules, day)}${player}`;
  const seedFor = (rules: string, day: number, player: string) => seedOf(`${FAKE_MARK}:${rules}:${day}:${player}`);
  const today = () => dayOf(Date.now());

  function fill(rules: string, day: number) {
    opened.add(day);
    if (filled.has(table(rules, day))) return;
    filled.add(table(rules, day));
    if (scenario() === "empty") return;
    for (let n = 1; n <= PLAYERS; n++) {
      const player = fakeAddress(n);
      const seed = seedFor(rules, day, player);
      runs.set(key(rules, day, player), gameOf(rules) === "apagon" ? autoplayLights(seed, n % 6) : autoplay(seed, 60 + n * 45));
    }
  }

  function record(player: string, { rules, day, moves, count }: Submission, commit: boolean): Verified {
    const played = replayRun(gameOf(rules), seedFor(rules, day, player), moves, count);
    if (!played) throw new ArcadeError("illegal");
    const before = profiles.get(`${rules}|${player}`) ?? { best: 0, runs: 0, streak: 0, lastDay: day - 1, badges: 0 };
    const best = runs.get(key(rules, day, player));
    const bestToday = !best || played.score > best.score;
    const streak = before.lastDay === day ? before.streak : before.lastDay === day - 1 ? before.streak + 1 : 1;
    if (commit) {
      if (bestToday) runs.set(key(rules, day, player), { score: played.score, count, moves, over: played.over });
      profiles.set(`${rules}|${player}`, {
        best: Math.max(before.best, played.score),
        runs: before.runs + 1,
        streak,
        lastDay: day,
        badges: before.badges | played.badges,
      });
    }
    return { score: played.score, bestToday, streak, newBadges: played.badges & ~before.badges };
  }

  const online = async (ms: number) => {
    await wait(ms);
    if (scenario() === "offline") throw new ArcadeError("network");
  };
  const failAt = (...codes: ArcadeErrorCode[]) => {
    const now = scenario() as ArcadeErrorCode;
    if (codes.includes(now)) throw new ArcadeError(now, "escenario del arcade falso", now === "unconfirmed" ? "0".repeat(64) : null);
  };

  return {
    id: FAKE_MARK,
    rulesOf: (gameId) => `${RULES}${gameId}`,
    async day() {
      await online(120);
      return today();
    },
    async boardSeed(rules, day, player) {
      await online(250);
      if (scenario().startsWith("unopened") && (!opened.has(day) || sameLedger(day))) return null;
      fill(rules, day);
      return seedFor(rules, day, player);
    },
    async openDay(payer) {
      await online(4000);
      if (scenario() === "unopened-wallet" && !payer) throw new ArcadeError("nobody_pays");
      readableAt.set(today(), Date.now() + LEDGER_MS);
      opened.add(today());
    },
    async top(rules, day) {
      await online(500);
      if (!scenario().startsWith("unopened")) fill(rules, day);
      const rows: Row[] = [...runs]
        .filter(([k]) => k.startsWith(table(rules, day)))
        .map(([k, run]) => ({ player: k.slice(table(rules, day).length), score: run.score, count: run.count }));
      return rows.sort((a, b) => b.score - a.score).slice(0, 20);
    },
    async run(rules, day, player) {
      await online(300);
      fill(rules, day);
      return runs.get(key(rules, day, player)) ?? null;
    },
    async profile(rules, player) {
      await online(300);
      return profiles.get(`${rules}|${player}`) ?? null;
    },
    async prepare(signer, submission) {
      await online(400);
      if (sameLedger(submission.day)) throw new ArcadeError("day_not_open");
      failAt("no_account", "day_closed", "illegal", "score_mismatch", "auth_unexpected", "busy", "session", "fee_too_high");
      const expected = record(signer.address, submission, false);
      return {
        expected,
        async send(onStage): Promise<Receipt> {
          onStage({ stage: "signing" });
          await wait(scenario() === "slow" ? 60_000 : 1800);
          failAt("cancelled", "wallet_changed", "nobody_pays");
          const hash = seedOf(`tx:${Date.now()}`);
          onStage({ stage: "replaying", hash });
          await wait(5200);
          failAt("unconfirmed", "failed");
          return { ...record(signer.address, submission, true), hash };
        },
      };
    },
    async settle(player, submission) {
      await online(900);
      if (scenario() === "unconfirmed") return { state: "missing" };
      return { state: "verified", receipt: { ...record(player, submission, true), hash: seedOf(`tx:${submission.moves}`) } };
    },
  };
}
