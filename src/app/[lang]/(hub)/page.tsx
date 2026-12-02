import { ContinuePlaying } from "@/components/games/ContinuePlaying";
import { CoverArt } from "@/components/games/CoverArt";
import { GameList, GameRow } from "@/components/games/GameCard";
import { HeroCarousel } from "@/components/games/HeroCarousel";
import { RowScroller } from "@/components/games/RowScroller";
import { Link } from "@/components/i18n/Link";
import { allGenres, featuredGames, games, gamesByGenre, newestGames, zkGamingWinners } from "@/lib/games/catalog";
import { genreLabel, localize } from "@/lib/games/i18n";
import { playableWithoutWallet } from "@/lib/games/labels";
import type { GameManifest } from "@/lib/games/types";
import { getDictionary } from "@/lib/i18n";
import { isLocale } from "@/lib/i18n/config";

/**
 * Arma las secciones de la tienda sin repetir: en cada una van primero los
 * juegos que todavía no salieron más arriba.
 */
function storeSections() {
  const seen = new Set<string>(featuredGames.map((g) => g.id));
  const fresh = (list: GameManifest[], limit: number) => {
    const sorted = [...list].sort((a, b) => Number(seen.has(a.id)) - Number(seen.has(b.id)));
    const row = sorted.slice(0, limit);
    row.forEach((g) => seen.add(g.id));
    return row;
  };
  const noWallet = games.filter(playableWithoutWallet);
  return {
    noWallet: fresh(noWallet, 3),
    newest: fresh(newestGames, 5),
    multiplayer: fresh(gamesByGenre("Multijugador"), 5),
    cards: fresh(gamesByGenre("Cartas"), 10),
    strategy: fresh(gamesByGenre("Estrategia"), 10),
    action: fresh(games.filter((g) => g.genres.some((x) => ["Arcade", "Peleas", "Shooter", "Plataformas"].includes(x))), 10),
    puzzle: fresh(gamesByGenre("Puzzle"), 10),
  };
}

export default async function StorePage({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) return null;
  const t = getDictionary(lang);
  const rows = storeSections();

  return (
    <div className="mx-auto max-w-[90rem]">
      <HeroCarousel games={featuredGames} />

      <ContinuePlaying />

      <GameRow title={t.home.podiumTitle} subtitle={t.home.podiumSubtitle} games={zkGamingWinners} ranked />

      {/* Lo que se puede abrir ya mismo, sin wallet: el panel destacado de la tienda. */}
      <section className="panel mt-10 p-5 sm:p-6">
        <div className="mb-5 flex items-center justify-between gap-4">
          <div>
            <h2 className="heading text-lg">{t.home.noWalletTitle}</h2>
            <p className="mt-1 text-[0.8125rem] text-muted">{t.home.noWalletSubtitle}</p>
          </div>
          <Link href="/explorar?sin-wallet=1" className="btn btn-outline btn-sm shrink-0">
            {t.common.viewAll}
          </Link>
        </div>
        <ul className="no-scrollbar -mx-5 flex snap-x scroll-px-5 gap-4 overflow-x-auto px-5 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-5 sm:overflow-visible sm:px-0">
          {rows.noWallet.map((game) => {
            const g = localize(game, lang);
            return (
              <li key={g.id} className="w-[72vw] max-w-80 shrink-0 snap-start sm:w-auto sm:max-w-none">
                <Link href={`/games/${g.id}`} className="group block rounded-(--radius-screen)">
                  <span className="relative block aspect-video overflow-hidden rounded-t-(--radius-screen) bg-surface-2">
                    <CoverArt game={g} alt="" />
                    <span aria-hidden="true" className="absolute inset-0 bg-white/0 transition-colors group-hover:bg-white/10" />
                  </span>
                  <span className="block rounded-b-(--radius-screen) bg-accent py-1.5 text-center text-xs font-semibold text-accent-ink">
                    {t.home.noWalletBadge}
                  </span>
                  <span className="heading mt-3 block truncate text-sm">{g.title}</span>
                  <span className="mt-0.5 block truncate text-xs text-muted">{g.tagline}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <div className="mt-10 grid gap-x-8 gap-y-8 md:grid-cols-3 md:divide-x md:divide-line">
        <GameList title={t.home.listPodium} games={zkGamingWinners} ranked />
        <div className="md:pl-8">
          <GameList title={t.home.listNewest} games={rows.newest} href="/explorar" />
        </div>
        <div className="md:pl-8">
          <GameList title={t.home.listMultiplayer} games={rows.multiplayer} href="/explorar?genero=Multijugador" />
        </div>
      </div>

      <RowScroller title={t.home.genresTitle}>
        {allGenres.map((genre) => {
          const sample = gamesByGenre(genre)[0];
          return (
            <li key={genre} className="w-[56vw] max-w-60 shrink-0 snap-start sm:w-60">
              <Link
                href={`/explorar?genero=${encodeURIComponent(genre)}`}
                className="group relative block aspect-[16/9] overflow-hidden rounded-(--radius-screen) bg-surface-2"
              >
                <CoverArt game={sample} alt="" className="opacity-45 transition-opacity group-hover:opacity-60" />
                <span className="absolute inset-0 bg-gradient-to-t from-black/85 to-transparent" />
                <span className="absolute inset-x-3 bottom-3 flex items-baseline justify-between gap-2">
                  <span className="heading text-sm">{genreLabel(genre, lang)}</span>
                  <span className="score text-xs text-white/60">{gamesByGenre(genre).length}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </RowScroller>

      <GameRow title={t.home.rowCards} games={rows.cards} href="/explorar?genero=Cartas" />
      <GameRow title={t.home.rowStrategy} games={rows.strategy} href="/explorar?genero=Estrategia" />
      <GameRow title={t.home.rowAction} games={rows.action} href="/explorar?genero=Arcade" />
      <GameRow title={t.home.rowPuzzle} games={rows.puzzle} href="/explorar?genero=Puzzle" />

      <footer className="mt-16 grid gap-x-10 gap-y-6 border-t border-line pt-8 text-[0.8125rem] md:grid-cols-3">
        <Pitch title={t.home.pitchInstallTitle}>{t.home.pitchInstallBody}</Pitch>
        <Pitch title={t.home.pitchAccountTitle}>{t.home.pitchAccountBody}</Pitch>
        <Pitch title={t.home.pitchDevTitle}>
          {t.home.pitchDevBody}{" "}
          <a href="https://github.com/Bitcoindefi/stellar-game-hub#cómo-sumar-un-juego" target="_blank" rel="noreferrer" className="link">
            {t.home.pitchDevLink}
          </a>
        </Pitch>
      </footer>
    </div>
  );
}

function Pitch({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="heading text-sm">{title}</h2>
      <p className="mt-1.5 max-w-[44ch] text-muted">{children}</p>
    </div>
  );
}
