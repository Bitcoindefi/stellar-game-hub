"use client";

import { useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { useLang, useT } from "@/components/i18n/I18nProvider";
import { Link } from "@/components/i18n/Link";
import { GamePlayer } from "@/components/play/GamePlayer";
import { dailyGame, dailyHref, getDailyGame } from "@/lib/daily/game";
import { localize } from "@/lib/games/i18n";
import { shortAddress } from "@/lib/stellar/config";
import { isAddress } from "@/lib/rankings/model";
import { DailyGame, useDailyGame } from "./DailyGame";
import { DailyOff } from "./DailyOff";
import { Screen } from "./DailyPlayer";
import { Spinner } from "./icons";
import { useArcadeQuery } from "./useDaily";

/**
 * Vuelve a ver la mejor partida de un jugador en un día: `?dia=` y `?jugador=`,
 * y `?juego=` si no es la del juego principal.
 * La partida y el tablero salen del contrato; el juego sólo la anima.
 */
export function ReplayPlayer() {
  const asked = useSearchParams().get("juego");
  const id = asked && getDailyGame(asked) ? asked : dailyGame?.id;
  // De un juego sin desafío no hay ninguna partida: se dice eso, no que el desafío está apagado.
  return id ? (
    <DailyGame id={id}>
      <Replay known={!asked || asked === id} />
    </DailyGame>
  ) : (
    <Replay known />
  );
}

function Replay({ known }: { known: boolean }) {
  const lang = useLang();
  const t = useT().daily;
  const params = useSearchParams();
  const day = Number(params.get("dia") ?? Number.NaN);
  const player = params.get("jugador");
  const valid = known && Number.isInteger(day) && day >= 0 && isAddress(player);
  const daily = useDailyGame();
  const game = useMemo(() => (daily ? localize(daily, lang) : null), [daily, lang]);

  const query = useArcadeQuery(valid ? `${day}:${player}` : null, async (arcade, rules) => {
    const [seed, run] = await Promise.all([arcade.boardSeed(rules, day, player as string), arcade.run(rules, day, player as string)]);
    return seed && run ? { seed, run } : { seed: null, run: null };
  });
  const found = query.data?.run && query.data.seed ? query.data : null;
  const replay = useMemo(
    () => (found?.run && found.seed ? { seed: found.seed, moves: found.run.moves, count: found.run.count, player: player as string } : null),
    [found, player],
  );

  if (!game) {
    return (
      <Screen>
        <DailyOff />
      </Screen>
    );
  }
  if (query.error) {
    return (
      <Screen>
        <h1 className="heading text-xl">{t.errors[query.error].title}</h1>
        <p className="mt-2 text-sm text-muted">{t.errors[query.error].body}</p>
        <button type="button" onClick={query.reload} className="btn btn-primary btn-lg btn-block mt-5">
          {t.retry}
        </button>
      </Screen>
    );
  }
  if (query.loading) {
    return (
      <Screen>
        <div role="status" className="text-center">
          <Spinner />
          <h1 className="heading mt-4 text-base">{t.replayLoading}</h1>
        </div>
      </Screen>
    );
  }
  if (!replay) {
    return (
      <Screen>
        <h1 className="heading text-xl">{t.replayMissing}</h1>
        <p className="mt-2 text-sm text-muted">{t.replayMissingBody}</p>
        <Link href={dailyHref(game.id)} className="btn btn-primary btn-lg btn-block mt-5">
          {t.back}
        </Link>
      </Screen>
    );
  }
  return (
    <GamePlayer
      key={replay.seed}
      game={game}
      session={{ mode: "replay", replay }}
      heading={t.replayOf(shortAddress(replay.player))}
      exitHref={dailyHref(game.id)}
      exitLabel={t.replayExit}
    />
  );
}
