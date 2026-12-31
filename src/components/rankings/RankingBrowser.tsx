"use client";

import { useSearchParams } from "next/navigation";
import { useAuth } from "@/components/auth/AuthProvider";
import { DailyGame } from "@/components/daily/DailyGame";
import { DailyTable } from "@/components/daily/DailyTable";
import { SourceTag } from "@/components/daily/SourceTag";
import { useNow } from "@/components/daily/useDaily";
import { useLang, useT } from "@/components/i18n/I18nProvider";
import { Link } from "@/components/i18n/Link";
import { CoverArt } from "@/components/games/CoverArt";
import { GameIcon, GameRows } from "@/components/games/GameCard";
import { dayOf } from "@/lib/daily/days";
import { dailyGame, dailyGames, dailyHref, dailyPlayHref, dailyRankingHref, getDailyGame, hasVerifiedRuns } from "@/lib/daily/game";
import { genreLabel } from "@/lib/games/i18n";
import type { GameManifest } from "@/lib/games/types";
import { FAKE_ARCADE } from "@/lib/stellar/arcade";
import { gamesInScope, parseScope, rankedGames, rankingGenres, scopeQuery, type RankingScope } from "@/lib/rankings/scope";
import { Leaderboard } from "./Leaderboard";

const hrefOf = (scope: RankingScope) => {
  const query = scopeQuery(scope);
  return query ? `/ranking?${query}` : "/ranking";
};

/**
 * Categorías que ya tienen al menos un juego que reporta puntajes. Una tabla
 * que por definición va a estar vacía no se ofrece (un link compartido a otra
 * categoría sigue funcionando: se suma a la lista mientras está elegida).
 */
const activeGenres = rankingGenres.filter((genre) => rankedGames.some((g) => g.genres.includes(genre)));

type ScopeItem = { key: string; href: string; label: string; active: boolean; icon?: React.ReactNode };

/**
 * Los rankings del hub: el general, uno por categoría y uno por juego. Cuál
 * se ve sale de la URL (`?genero=`, `?juego=`), así cada uno se puede
 * compartir. Arriba se elige la tabla con etiquetas; abajo va la tabla. Si
 * está vacía, se ofrecen los juegos que suman a esa tabla, listos para jugar.
 *
 * Aparte van las del Desafío diario (`?verificado=1`, o el id del juego), que son otra cosa: sus
 * puntajes los calculó un contrato, y los demás los informa el navegador de cada
 * jugador. Cada tabla dice de qué tipo es, y nunca se mezclan ni se suman.
 */
export function RankingBrowser() {
  const lang = useLang();
  const dict = useT();
  const t = dict.ranking;
  const { session, ready } = useAuth();
  const params = useSearchParams();
  const scope = parseScope(new URLSearchParams(params.toString()));
  const asked = params.get("verificado");
  /** El juego de la tabla verificada que se ve. null si se ve una de las otras. */
  const verified = asked === null ? null : (getDailyGame(asked) ?? dailyGame);
  const game = scope.kind === "game" ? scope.game : null;

  const genres = scope.kind === "genre" && !activeGenres.includes(scope.genre) ? [...activeGenres, scope.genre] : activeGenres;
  const categories: ScopeItem[] = [{ kind: "all" } as RankingScope, ...genres.map((genre): RankingScope => ({ kind: "genre", genre }))].map((item) => ({
    key: item.kind === "genre" ? item.genre : "all",
    href: hrefOf(item),
    label: item.kind === "genre" ? genreLabel(item.genre, lang) : t.general,
    active: !verified && item.kind === scope.kind && (item.kind !== "genre" || (scope.kind === "genre" && item.genre === scope.genre)),
  }));
  const byGame: ScopeItem[] = rankedGames.map((g) => ({
    key: g.id,
    href: hrefOf({ kind: "game", game: g }),
    label: g.title,
    active: !verified && game?.id === g.id,
    icon: (
      <span className="-ml-1.5 h-6 w-6 shrink-0 overflow-hidden rounded-[6px]">
        <CoverArt game={g} shape="tall" alt="" />
      </span>
    ),
  }));

  const title = game ? game.title : scope.kind === "genre" ? genreLabel(scope.genre, lang) : t.general;
  const how = game ? (game.sdk ? t.howGame : t.notReporting(game.title)) : t.howPoints;
  // En la tabla de un juego el botón de jugar ya está en el encabezado.
  const playable = game ? [] : gamesInScope(scope);

  return (
    <div className="grid gap-x-14 gap-y-10 lg:grid-cols-[19rem_minmax(0,1fr)]">
      <nav aria-label={t.choose} className="flex min-w-0 flex-col gap-5">
        {dailyGame && (
          <ScopeList
            label={FAKE_ARCADE ? dict.daily.simulatedTag : dict.daily.rankingGroup}
            items={dailyGames.map((g) => ({ key: g.id, href: dailyRankingHref(g.id), label: dict.daily.rankingItem(g.title), active: verified?.id === g.id }))}
          />
        )}
        <ScopeList label={t.byCategory} items={categories} />
        <div>
          <ScopeList label={t.byGame} items={byGame} />
          <p className="mt-2.5 text-sm text-muted">{t.onlyReporting}</p>
        </div>
      </nav>

      {verified ? (
        <DailyGame id={verified.id}>
          <VerifiedRanking game={verified} />
        </DailyGame>
      ) : (
        <section aria-labelledby="ranking-title" className="max-w-3xl">
          <div className="flex items-center gap-4">
            {game && <GameIcon game={game} />}
            <div className="min-w-0">
              <h2 id="ranking-title" className="heading text-[1.625rem]">
                {title}
              </h2>
              <p className="mt-0.5 text-sm text-muted">{how}</p>
              <p className="mt-1.5">
                <SourceTag verified={false} />
              </p>
            </div>
            {game && (
              <Link href={`/play/${game.id}`} className="btn btn-primary ml-auto shrink-0">
                {t.play}
              </Link>
            )}
          </div>

          {game && hasVerifiedRuns(game) && (
            <p className="mt-4 text-sm text-muted">
              {dict.daily.rankingAlso}{" "}
              <Link href={dailyRankingHref(game.id)} className="link">
                {dict.daily.seeTable}
              </Link>
            </p>
          )}

          <div className="mt-4">
            <Leaderboard
              query={scopeQuery(scope)}
              emptyAction={
                playable.length > 0 ? (
                  <div className="mt-8">
                    <h3 className="heading mb-1 text-lg">{t.firstScore}</h3>
                    <GameRows games={playable} />
                  </div>
                ) : undefined
              }
            />
          </div>

          {ready && !session && (
            <p className="mt-5 text-sm text-muted">
              {t.signIn}{" "}
              <Link href="/profile" className="link">
                {t.signInLink}
              </Link>
            </p>
          )}
          <p className="mt-5 max-w-[68ch] text-sm text-muted">{t.disclaimer}</p>
        </section>
      )}
    </div>
  );
}

/** La tabla del día, con puntajes que calculó un contrato. */
function VerifiedRanking({ game }: { game: GameManifest }) {
  const {
    daily: t,
    ranking: { play },
  } = useT();
  const now = useNow();
  return (
    <section aria-labelledby="ranking-title" className="max-w-3xl">
      <div className="flex items-center gap-4">
        <div className="min-w-0">
          <h2 id="ranking-title" className="heading text-[1.625rem]">
            {dailyGames.length > 1 ? `${t.name}: ${game.title}` : t.name}
          </h2>
          <p className="mt-0.5 text-sm text-muted">{FAKE_ARCADE ? t.simRankingHow : t.rankingHow}</p>
        </div>
        <Link href={dailyPlayHref(game.id)} aria-label={t.playToday} className="btn btn-primary ml-auto shrink-0">
          {play}
        </Link>
      </div>
      <div className="mt-4">
        <DailyTable today={now === null ? null : dayOf(now)} />
      </div>
      <p className="mt-5 max-w-[68ch] text-sm text-muted">
        {t.howPrizes}{" "}
        <Link href={dailyHref(game.id)} className="link">
          {t.rankingLink}
        </Link>
      </p>
    </section>
  );
}

/** Una fila de rankings para elegir: carril que se desliza en celular, etiquetas en varias líneas en pantallas anchas. */
function ScopeList({ label, items }: { label: string; items: ScopeItem[] }) {
  return (
    <div className="min-w-0">
      <p className="field-label">{label}</p>
      <ul className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:overflow-visible md:px-0">
        {items.map((item) => (
          <li key={item.key} className="shrink-0">
            <Link href={item.href} aria-current={item.active ? "page" : undefined} className="tag">
              {item.icon}
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
