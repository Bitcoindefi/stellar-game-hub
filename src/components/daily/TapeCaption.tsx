"use client";

import { useMemo } from "react";
import { useT } from "@/components/i18n/I18nProvider";
import { Link } from "@/components/i18n/Link";
import { IconPlay } from "@/components/shell/icons";
import { dayOf } from "@/lib/daily/days";
import type { FeaturedRun } from "@/lib/daily/featured";
import { replayHref } from "@/lib/daily/game";
import { movesFromText } from "@/lib/daily/moves";
import { sampleTape, type TapeRun } from "@/lib/daily/sample";
import * as engine from "@/lib/replay/engine-2048";
import { shortAddress } from "@/lib/stellar/config";
import { useDailyGame } from "./DailyGame";
import { useNow } from "./useDaily";

/** La partida que pasa por la cinta: la del contrato si hay, y si no, la de muestra. */
export function useFeaturedTape(featured: FeaturedRun | null): TapeRun {
  return useMemo(() => (featured ? { ...featured, moves: engine.decodeMoves(movesFromText(featured.moves), featured.count) } : sampleTape), [featured]);
}

/** De quién es la partida del contrato que se está viendo, y dónde mirarla entera. */
export function RunCredit({ featured, className = "" }: { featured: FeaturedRun; className?: string }) {
  const dict = useT();
  const t = dict.ux.tape;
  const now = useNow();
  const gameId = useDailyGame()?.id ?? "";
  const ago = now === null ? null : dayOf(now) - featured.day;
  const title = ago === 0 ? t.today : ago === 1 ? t.yesterday : t.lastBest;
  return (
    <div className={className}>
      <p className="text-sm leading-snug text-muted">
        <strong className="block text-base text-text">{title(featured.score.toLocaleString(dict.locale))}</strong>
        {/* Las uniones invisibles evitan que la dirección se corte en los puntos suspensivos. */}
        {t.verifiedBy(shortAddress(featured.player).replace("…", "\u2060…\u2060"))}
      </p>
      <Link href={replayHref(gameId, featured.day, featured.player)} className="btn btn-get mt-2">
        <IconPlay size={12} />
        {t.watch}
      </Link>
    </div>
  );
}

/** Por qué jugada va la cinta y cuántos puntos lleva. Lo importante está escrito aparte. */
export function RunCounter({ featured, run, className = "" }: { featured: FeaturedRun | null; run: { count: number; score: number }; className?: string }) {
  const dict = useT();
  const t = dict.ux.tape;
  const format = (n: number) => n.toLocaleString(dict.locale);
  return (
    <p aria-hidden="true" className={`flex items-baseline justify-between gap-2 text-[0.8125rem] text-muted ${className}`}>
      <span className="score">{featured ? t.move(format(run.count), format(featured.count)) : t.sample(run.count, sampleTape.count)}</span>
      <span className="cifra text-lg text-text">{format(run.score)}</span>
    </p>
  );
}
