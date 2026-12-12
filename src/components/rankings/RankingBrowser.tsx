"use client";

import { useSearchParams } from "next/navigation";
import { useAuth } from "@/components/auth/AuthProvider";
import { useLang, useT } from "@/components/i18n/I18nProvider";
import { Link } from "@/components/i18n/Link";
import { GameIcon } from "@/components/games/GameCard";
import { genreLabel } from "@/lib/games/i18n";
import { parseScope, rankedGames, rankingGenres, scopeQuery, type RankingScope } from "@/lib/rankings/scope";
import { Leaderboard } from "./Leaderboard";

const hrefOf = (scope: RankingScope) => {
  const query = scopeQuery(scope);
  return query ? `/ranking?${query}` : "/ranking";
};

/**
 * Los rankings del hub: el general, uno por categoría y uno por juego. Cuál
 * se ve sale de la URL (`?genero=`, `?juego=`), así cada uno se puede
 * compartir.
 */
export function RankingBrowser() {
  const lang = useLang();
  const t = useT().ranking;
  const { session, ready } = useAuth();
  const scope = parseScope(new URLSearchParams(useSearchParams().toString()));
  const game = scope.kind === "game" ? scope.game : null;

  const title = game ? game.title : scope.kind === "genre" ? genreLabel(scope.genre, lang) : t.general;
  const how = game ? (game.sdk ? t.howGame : t.notReporting(game.title)) : t.howPoints;

  return (
    <div className="grid gap-x-10 gap-y-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
      <nav aria-label={t.choose} className="min-w-0">
        <p className="field-label">{t.byCategory}</p>
        <ul className="no-scrollbar -mx-4 mt-2 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:flex-col lg:gap-0.5 lg:overflow-visible lg:px-0">
          {[{ kind: "all" } as RankingScope, ...rankingGenres.map((genre): RankingScope => ({ kind: "genre", genre }))].map((item) => {
            const active = item.kind === scope.kind && (item.kind !== "genre" || (scope.kind === "genre" && item.genre === scope.genre));
            return (
              <li key={item.kind === "genre" ? item.genre : "all"} className="shrink-0">
                <Link href={hrefOf(item)} className="tag lg:w-full lg:justify-start" aria-current={active ? "page" : undefined}>
                  {item.kind === "genre" ? genreLabel(item.genre, lang) : t.general}
                </Link>
              </li>
            );
          })}
        </ul>

        <p className="field-label mt-6">{t.byGame}</p>
        <ul className="no-scrollbar -mx-4 mt-2 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:flex-col lg:gap-0.5 lg:overflow-visible lg:px-0">
          {rankedGames.map((g) => {
            const active = game?.id === g.id;
            return (
              <li key={g.id} className="shrink-0">
                <Link
                  href={hrefOf({ kind: "game", game: g })}
                  className="tag lg:w-full lg:justify-start"
                  aria-current={active ? "page" : undefined}
                >
                  {g.title}
                </Link>
              </li>
            );
          })}
        </ul>
        <p className="mt-3 text-[0.8125rem] text-faint">{t.onlyReporting}</p>
      </nav>

      <section aria-labelledby="ranking-title" className="min-w-0">
        <div className="flex items-center gap-4">
          {game && <GameIcon game={game} />}
          <div className="min-w-0">
            <h2 id="ranking-title" className="heading text-xl">
              {title}
            </h2>
            <p className="mt-0.5 text-sm text-muted">{how}</p>
          </div>
          {game && (
            <Link href={`/play/${game.id}`} className="btn btn-get ml-auto shrink-0">
              {t.play}
            </Link>
          )}
        </div>

        <div className="mt-4">
          <Leaderboard query={scopeQuery(scope)} />
        </div>

        {ready && !session && (
          <p className="mt-5 text-sm text-muted">
            {t.signIn}{" "}
            <Link href="/profile" className="link">
              {t.signInLink}
            </Link>
          </p>
        )}
        <p className="mt-5 max-w-[68ch] text-[0.8125rem] text-faint">{t.disclaimer}</p>
      </section>
    </div>
  );
}
