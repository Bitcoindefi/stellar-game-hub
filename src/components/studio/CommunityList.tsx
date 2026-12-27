"use client";

import { GameCard, GameGrid, GameRows } from "@/components/games/GameCard";
import { useT } from "@/components/i18n/I18nProvider";
import type { GameManifest } from "@/lib/games/types";
import { shortAddress } from "@/lib/stellar/config";
import { FAKE_STUDIO } from "@/lib/stellar/studio";
import { useVisibleGames } from "@/lib/takedowns/client";

/** Quién firmó un juego, o que es simulado. */
function useSignedBy() {
  const t = useT();
  return (game: GameManifest) => (FAKE_STUDIO ? t.daily.simulatedTag : t.studio.game.signedBy(shortAddress(game.community?.author ?? "")));
}

/** Lo que va debajo del título en la tarjeta: quién lo hizo y con qué cuenta lo firmó. */
export function CommunityFooter({ game }: { game: GameManifest }) {
  const signedBy = useSignedBy();
  return (
    <>
      <p className="mt-1 truncate text-[0.9375rem] text-muted">{game.author.name}</p>
      <p className="truncate text-sm text-muted">{signedBy(game)}</p>
    </>
  );
}

/** Juegos de la comunidad con las piezas de la tienda. En cada uno se lee quién lo hizo y con qué cuenta lo firmó. */
export function CommunityList({ games }: { games: GameManifest[] }) {
  const visible = useVisibleGames(games);
  const signedBy = useSignedBy();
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
                footer={<CommunityFooter game={game} />}
              />
            </li>
          ))}
        </GameGrid>
      </div>
    </>
  );
}
