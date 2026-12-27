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
import { useNow } from "./useDaily";

/** La partida que pasa por la cinta: la del contrato si hay, y si no, la de muestra. */
export function useFeaturedTape(featured: FeaturedRun | null): TapeRun {
  return useMemo(() => (featured ? { ...featured, moves: engine.decodeMoves(movesFromText(featured.moves), featured.count) } : sampleTape), [featured]);
}

/** Qué partida se está viendo, por dónde va y, si es del contrato, dónde verla entera. */
export function TapeCaption({ featured, run, className = "" }: { featured: FeaturedRun | null; run: { count: number; score: number }; className?: string }) {
  const dict = useT();
  const t = dict.ux.tape;
  const now = useNow();
  const ago = featured && now !== null ? dayOf(now) - featured.day : null;
  const format = (n: number) => n.toLocaleString(dict.locale);
  return (
    <div className={`text-muted ${className}`}>
      <p aria-hidden="true" className="flex items-baseline justify-between gap-2 text-[0.8125rem]">
        <span className="score">{featured ? t.move(format(run.count), format(featured.count)) : t.sample(run.count, sampleTape.count)}</span>
        <span className="cifra text-lg text-text">{format(run.score)}</span>
      </p>
      {featured && (
        <>
          <p className="mt-1 text-sm leading-snug">
            <strong className="block text-[0.9375rem] text-text">{(ago === 0 ? t.today : ago === 1 ? t.yesterday : t.lastBest)(format(featured.score))}</strong>
            {t.verifiedBy(shortAddress(featured.player))}
          </p>
          <Link href={replayHref(featured.day, featured.player)} className="btn btn-get mt-2.5">
            <IconPlay size={12} />
            {t.watch}
          </Link>
        </>
      )}
    </div>
  );
}
