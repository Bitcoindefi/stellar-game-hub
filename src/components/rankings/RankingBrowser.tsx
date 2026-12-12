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

  const categories = [{ kind: "all" } as RankingScope, ...rankingGenres.map((genre): RankingScope => ({ kind: "genre", genre }))].map((item) => ({
    key: item.kind === "genre" ? item.genre : "all",
    href: hrefOf(item),
    label: item.kind === "genre" ? genreLabel(item.genre, lang) : t.general,
    active: item.kind === scope.kind && (item.kind !== "genre" || (scope.kind === "genre" && item.genre === scope.genre)),
  }));
  const byGame = rankedGames.map((g) => ({ key: g.id, href: hrefOf({ kind: "game", game: g }), label: g.title, active: game?.id === g.id }));

  const title = game ? game.title : scope.kind === "genre" ? genreLabel(scope.genre, lang) : t.general;
  const how = game ? (game.sdk ? t.howGame : t.notReporting(game.title)) : t.howPoints;

  return (
    <div className="grid gap-x-10 gap-y-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
      <nav aria-label={t.choose} className="min-w-0">
        <ScopeList label={t.byCategory} items={categories} />
        <div className="mt-5">
          <ScopeList label={t.byGame} items={byGame} />
        </div>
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

/**
 * Una lista de rankings para elegir. En celular es un carril de etiquetas; en
 * pantallas anchas, una columna de filas como la barra lateral.
 */
function ScopeList({ label, items }: { label: string; items: { key: string; href: string; label: string; active: boolean }[] }) {
  return (
    <>
      <p className="field-label">{label}</p>
      <ul className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:flex-col lg:gap-0.5 lg:overflow-visible lg:px-0">
        {items.map((item) => (
          <li key={item.key} className="shrink-0">
            <Link
              href={item.href}
              aria-current={item.active ? "page" : undefined}
              className={`tag lg:flex lg:h-9 lg:rounded-(--radius-screen) lg:border-0 lg:px-3 lg:text-[0.9375rem] ${
                item.active ? "lg:bg-surface-3 lg:text-text" : "lg:hover:bg-surface-2"
              }`}
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
