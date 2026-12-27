"use client";

import { GameCard, SectionHeader } from "@/components/games/GameCard";
import { YourGameHere } from "@/components/games/YourGameHere";
import { useT } from "@/components/i18n/I18nProvider";
import type { GameManifest } from "@/lib/games/types";
import { STUDIO_ON } from "@/lib/stellar/studio";
import { useVisibleGames } from "@/lib/takedowns/client";
import { CommunityFooter } from "./CommunityList";

const SLOT = "w-[78vw] max-w-80 shrink-0 snap-start md:w-auto md:max-w-none";

/**
 * La fila de la comunidad para la portada. `games` sale de `communityGames()`
 * (src/lib/studio/community.ts). Con la función apagada no muestra nada. El
 * último lugar es siempre el del próximo juego, y si todavía faltan otros, esos
 * lugares se ven vacíos: son agujeros de verdad, no juegos inventados.
 */
export function CommunityRow({ games }: { games: GameManifest[] }) {
  const t = useT().studio.row;
  const visible = useVisibleGames(games);
  if (!STUDIO_ON) return null;
  const shown = visible.slice(0, visible.length >= 7 ? 7 : 3);
  const holes = shown.length < 3 ? 3 - shown.length : 0;
  return (
    <section className="mt-14 md:mt-20">
      <SectionHeader title={t.title} subtitle={shown.length === 0 ? t.empty : t.subtitle} href={shown.length === 0 ? undefined : "/comunidad"} hrefLabel={t.all} />
      <ul className="no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 pb-1 md:mx-0 md:grid md:grid-cols-2 md:gap-x-6 md:gap-y-9 md:overflow-visible md:px-0 lg:grid-cols-4">
        {shown.map((game) => (
          <li key={game.id} className={SLOT}>
            <GameCard game={game} footer={<CommunityFooter game={game} />} />
          </li>
        ))}
        <li className={SLOT}>
          <YourGameHere />
        </li>
        {Array.from({ length: holes }, (_, i) => (
          <li key={i} aria-hidden="true" className={`${SLOT} max-md:w-[40vw]`}>
            <span className="ventana block aspect-video bg-hueco max-md:aspect-auto max-md:h-[43.875vw] max-md:max-h-45" />
          </li>
        ))}
      </ul>
    </section>
  );
}
