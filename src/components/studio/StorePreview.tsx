"use client";

import { useId } from "react";
import { GameCard, GameListRow } from "@/components/games/GameCard";
import { useLang, useT } from "@/components/i18n/I18nProvider";
import { localize } from "@/lib/games/i18n";
import type { GameManifest } from "@/lib/games/types";

/** La vista previa: las mismas piezas que usa la tienda, con lo que el autor va escribiendo. No se puede tocar. */
export function StorePreview({ game }: { game: GameManifest }) {
  const t = useT().studio.publish;
  const shown = localize(game, useLang());
  const id = useId();
  return (
    <section aria-labelledby={id} className="panel p-5">
      <h2 id={id} className="text-sm text-muted">
        {t.previewTitle}
      </h2>
      <div inert className="mt-4">
        <div className="hidden w-44 lg:block">
          <GameCard game={game} />
        </div>
        <div className="border-b border-line lg:mt-4 lg:border-t">
          <GameListRow game={game} />
        </div>
      </div>
      <p className="mt-4 text-sm">{shown.tagline}</p>
    </section>
  );
}
