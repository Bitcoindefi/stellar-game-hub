import { cacheLife } from "next/cache";
import { ARCADE_ADDRESSES, FAKE_ARCADE, getArcade } from "@/lib/stellar/arcade";
import { dailyGame } from "./game";
import { replayRun } from "./moves";

/** Una partida de la tabla con todo lo que hace falta para volver a jugarla. */
export type FeaturedRun = { day: number; player: string; score: number; count: number; seed: string; /** En base64url. */ moves: string };

/** Hasta cuántos días para atrás se busca: el contrato guarda las partidas 30. */
const LOOK_BACK = 7;
/** La portada no espera más que esto a la red. */
const PATIENCE_MS = 8_000;

async function readFeatured(): Promise<FeaturedRun | null> {
  const arcade = await getArcade();
  const rules = arcade && dailyGame ? arcade.rulesOf(dailyGame.id) : null;
  if (!arcade || !rules) return null;
  const today = await arcade.day();
  for (let day = today; day > today - LOOK_BACK; day--) {
    const [best] = await arcade.top(rules, day);
    if (!best) continue;
    const [run, seed] = await Promise.all([arcade.run(rules, day, best.player), arcade.boardSeed(rules, day, best.player)]);
    // Se la vuelve a jugar también acá: si no da lo mismo que en el contrato, no se muestra.
    if (!run || !seed || replayRun(seed, run.moves, run.count)?.score !== run.score) return null;
    return { day, player: best.player, score: run.score, count: run.count, seed, moves: run.moves };
  }
  return null;
}

/**
 * La mejor partida del último día con partidas, leída del contrato en el
 * servidor: así la portada muestra una de verdad sin que el navegador baje el
 * SDK de Stellar. Se relee cada pocos minutos. null si el desafío está apagado,
 * si nadie jugó en la semana o si la red no contestó; ahí queda la de muestra
 * (sample.ts), que se presenta como lo que es.
 */
export async function featuredRun(): Promise<FeaturedRun | null> {
  "use cache";
  if (!ARCADE_ADDRESSES || FAKE_ARCADE) return null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const late = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("la red no contestó a tiempo")), PATIENCE_MS);
    });
    const run = await Promise.race([readFeatured(), late]);
    cacheLife({ stale: 300, revalidate: 300, expire: 86_400 });
    return run;
  } catch (e) {
    console.info(`Portada sin partida del contrato: ${e instanceof Error ? e.message : e}`);
    cacheLife({ stale: 300, revalidate: 60, expire: 86_400 });
    return null;
  } finally {
    clearTimeout(timer);
  }
}
