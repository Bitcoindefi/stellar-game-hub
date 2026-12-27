import { ArcadeError, getArcade, type Signer } from "@/lib/stellar/arcade";

/** El tablero del día de una cuenta, y contra qué contratos se verifica. */
export type Board = { player: string; day: number; seed: string; arcade: string; rules: string };

/**
 * Abrir el día es una sola transacción para todo el mundo. Se comparte entre las
 * pantallas: si ya la mandó el Desafío diario, el launcher espera la misma.
 */
let opening: Promise<void> | null = null;

/**
 * El contrato entrega los tableros recién en el ledger siguiente al del sorteo,
 * para que nadie pueda elegir con qué semilla se queda: unos 5 segundos. Se
 * vuelve a leer hasta 12 antes de darlo por fallado.
 */
const READ_TRIES = 9;
const READ_EVERY_MS = 1500;

/**
 * Lee el tablero de hoy de una cuenta. Si nadie jugó todavía, abre el día sin
 * que haya que firmar nada; con `payer`, lo abre y lo paga esa wallet. Dos
 * personas a la vez no es problema: el contrato devuelve la semilla que ya está.
 */
export async function dealBoard(gameId: string, player: string, { onOpening, payer }: { onOpening?: () => void; payer?: Signer } = {}): Promise<Board> {
  const arcade = await getArcade();
  const rules = arcade?.rulesOf(gameId);
  if (!arcade || !rules) throw new ArcadeError("failed", "sin contrato");
  const day = await arcade.day();
  let seed = await arcade.boardSeed(rules, day, player);
  if (!seed) {
    onOpening?.();
    if (payer) opening = null;
    opening ??= arcade.openDay(payer).finally(() => {
      opening = null;
    });
    await opening;
    for (let attempt = 0; attempt < READ_TRIES && !seed; attempt++) {
      if (attempt > 0) await new Promise((resolve) => setTimeout(resolve, READ_EVERY_MS));
      // Un corte en el medio no es el final: decide el último intento.
      seed = await arcade.boardSeed(rules, day, player).catch((e) => {
        if (attempt === READ_TRIES - 1) throw e;
        return null;
      });
    }
  }
  if (!seed) throw new ArcadeError("day_not_open");
  return { player, day, seed, arcade: arcade.id, rules };
}
