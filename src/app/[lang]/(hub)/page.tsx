import { BrandEmblem } from "@/components/BrandEmblem";
import { DailyBanner } from "@/components/daily/DailyBanner";
import { ContinuePlaying } from "@/components/games/ContinuePlaying";
import { GameRows, GameShelf, SectionHeader } from "@/components/games/GameCard";
import { HeroCarousel } from "@/components/games/HeroCarousel";
import { Link } from "@/components/i18n/Link";
import { allGenres, featuredGames, gamesByGenre, generalGames, stellarWeb3Games } from "@/lib/games/catalog";
import { genreLabel } from "@/lib/games/i18n";
import type { GameManifest } from "@/lib/games/types";
import { getDictionary } from "@/lib/i18n";
import { isLocale } from "@/lib/i18n/config";

/** Los destacados de una sección; si hay menos de dos, la sección entera (hasta cinco). */
function heroOf(list: GameManifest[]) {
  const featured = featuredGames.filter((g) => list.includes(g));
  return featured.length >= 2 ? featured : list.slice(0, 5);
}

/** Con menos juegos que esto, "Todos los juegos" sólo repetiría lo de arriba. */
const MIN_FOR_ALL = 6;

/** Los géneros de la fila de acción, en el orden en que se elige su link. */
const ACTION_GENRES = ["Arcade", "Peleas", "Shooter", "Plataformas"];

/**
 * Arma las secciones de la tienda sin repetir: en cada una van primero los
 * juegos que todavía no salieron más arriba, y una fila que no suma ningún
 * juego nuevo no se muestra. Es la sección "Juegos": lo Web3 tiene sus
 * propias páginas y acá sólo asoma en una fila al final.
 */
function storeSections() {
  const ofGenre = (genre: string) => gamesByGenre(genre, generalGames);
  const seen = new Set<string>(heroOf(generalGames).map((g) => g.id));
  const fresh = (list: GameManifest[], limit: number) => {
    const sorted = [...list].sort((a, b) => Number(seen.has(a.id)) - Number(seen.has(b.id)));
    const row = sorted.slice(0, limit);
    if (row.every((g) => seen.has(g.id))) return [];
    row.forEach((g) => seen.add(g.id));
    return row;
  };
  // En este orden: cada fila sólo cuenta como visto lo de las de arriba.
  const ranked = fresh(generalGames.filter((g) => g.sdk), 6);
  const cards = fresh(ofGenre("Cartas"), 10);
  const strategy = fresh(ofGenre("Estrategia"), 10);
  const action = fresh(generalGames.filter((g) => g.genres.some((x) => ACTION_GENRES.includes(x))), 10);
  const puzzle = fresh(ofGenre("Puzzle"), 10);
  // "Ver todos" filtra por un género que de verdad tiene la fila.
  const actionGenre = ACTION_GENRES.find((genre) => action.some((g) => g.genres.includes(genre)));
  return {
    ranked,
    cards,
    strategy,
    action,
    actionHref: actionGenre ? `/explorar?genero=${encodeURIComponent(actionGenre)}` : "/explorar",
    puzzle,
  };
}

/** Web3 en Stellar: primero los destacados. */
const web3Row = [...stellarWeb3Games].sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured))).slice(0, 12);

export default async function StorePage({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) return null;
  const t = getDictionary(lang);
  const rows = storeSections();

  return (
    <div className="mx-auto max-w-[90rem]">
      <h1 className="title text-[2rem]">{t.nav.discover}</h1>
      <p className="mb-5 mt-1.5 max-w-[60ch] text-muted">{t.home.intro}</p>

      <DailyBanner />

      <HeroCarousel games={heroOf(generalGames)} />

      <ContinuePlaying />

      {rows.ranked.length > 0 && (
        <section className="mt-9">
          <SectionHeader title={t.home.rankedTitle} subtitle={t.home.rankedSubtitle} href="/explorar?ranking=1" hrefLabel={t.common.viewAll} />
          <GameRows games={rows.ranked} columns />
        </section>
      )}

      {allGenres.length > 0 && (
        <section className="mt-9">
          <SectionHeader title={t.home.genresTitle} />
          <ul className="mt-3 flex flex-wrap gap-2">
            {allGenres.map((genre) => (
              <li key={genre}>
                <Link href={`/explorar?genero=${encodeURIComponent(genre)}`} className="tag">
                  {genreLabel(genre, lang)}
                  <span className="score text-xs text-faint">{gamesByGenre(genre).length}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <GameShelf title={t.home.rowCards} games={rows.cards} href="/explorar?genero=Cartas" />
      <GameShelf title={t.home.rowStrategy} games={rows.strategy} href="/explorar?genero=Estrategia" />
      <GameShelf title={t.home.rowAction} games={rows.action} href={rows.actionHref} />
      <GameShelf title={t.home.rowPuzzle} games={rows.puzzle} href="/explorar?genero=Puzzle" />
      {generalGames.length >= MIN_FOR_ALL && <GameShelf title={t.home.allTitle} games={generalGames} href="/explorar" />}

      {/*
        Al final, una sola fila de Web3, con su nombre: no se mezcla con las
        de arriba y cada card dice en qué cadena y en qué red corre.
      */}
      <GameShelf title={t.home.web3Title} subtitle={t.home.web3Subtitle} games={web3Row} href="/web3" compact />

      {/*
        Cierre de la tienda: la firma del hub (el emblema y el nombre) y para
        qué sirve. El emblema va acá abajo y no arriba para no competir con
        las capturas, que son las que ponen el color.
      */}
      <footer className="mt-14 grid gap-x-10 gap-y-6 border-t border-line pt-8 text-sm md:grid-cols-3 lg:grid-cols-[8rem_repeat(3,minmax(0,1fr))]">
        <div className="flex items-center gap-4 md:col-span-3 lg:col-span-1 lg:flex-col lg:items-start lg:gap-3">
          <BrandEmblem className="w-20 lg:w-32" sizes="(min-width: 1024px) 128px, 80px" />
          <p className="heading text-[0.9375rem]">{t.site.name}</p>
        </div>
        <Pitch title={t.home.pitchInstallTitle}>{t.home.pitchInstallBody}</Pitch>
        <Pitch title={t.home.pitchAccountTitle}>{t.home.pitchAccountBody}</Pitch>
        <Pitch title={t.home.pitchDevTitle}>
          {t.home.pitchDevBody}{" "}
          <a href="https://github.com/Bitcoindefi/stellar-game-hub#cómo-sumar-un-juego" target="_blank" rel="noreferrer" className="link">
            {t.home.pitchDevLink}
          </a>
          {" · "}
          <Link href="/modelos" className="link">
            {t.home.pitchModelsLink}
          </Link>
        </Pitch>
        <p className="flex flex-wrap gap-x-5 gap-y-1 text-[0.8125rem] text-muted md:col-span-3 lg:col-span-4">
          <Link href="/creditos" className="hover:text-text">
            {t.home.legalCredits}
          </Link>
          <Link href="/legal/takedown" className="hover:text-text">
            {t.home.legalTakedown}
          </Link>
        </p>
      </footer>
    </div>
  );
}

function Pitch({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="heading text-[0.9375rem]">{title}</h2>
      <p className="mt-1.5 max-w-[44ch] text-muted">{children}</p>
    </div>
  );
}
