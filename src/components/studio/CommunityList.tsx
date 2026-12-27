"use client";

import { GameCard, GameGrid, GameRows } from "@/components/games/GameCard";
import { useT } from "@/components/i18n/I18nProvider";
import type { GameManifest } from "@/lib/games/types";
import { shortAddress } from "@/lib/stellar/config";
import { FAKE_STUDIO } from "@/lib/stellar/studio";
import { useVisibleGames } from "@/lib/takedowns/client";

/** Juegos de la comunidad con las piezas de la tienda. En cada uno se lee quién lo hizo y con qué cuenta lo firmó. */
export function CommunityList({ games }: { games: GameManifest[] }) {
  const t = useT();
  const visible = useVisibleGames(games);
  const signedBy = (game: GameManifest) => (FAKE_STUDIO ? t.daily.simulatedTag : t.studio.game.signedBy(shortAddress(game.community?.author ?? "")));
  return (
    <>
      <div className="lg:hidden">
        <GameRows games={visible} detail={(game) => `${game.author.name}. ${signedBy(game)}`} />
      </div>
      <div className="hidden lg:block">
        <GameGrid>
          {visible.map((game) => (
            <li key={game.id} className="min-w-0">
              <GameCard
                game={game}
                footer={
                  <>
                    <p className="mt-0.5 truncate text-[0.8125rem] text-muted">{game.author.name}</p>
                    <p className="mt-0.5 truncate text-[0.8125rem] text-muted">{signedBy(game)}</p>
                  </>
                }
              />
            </li>
          ))}
        </GameGrid>
      </div>
    </>
  );
}
