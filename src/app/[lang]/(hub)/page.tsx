import { BrandEmblem } from "@/components/BrandEmblem";
import { ContinuePlaying } from "@/components/games/ContinuePlaying";
import { GameRows, GameShelf, SectionHeader } from "@/components/games/GameCard";
import { HeroCarousel } from "@/components/games/HeroCarousel";
import { Link } from "@/components/i18n/Link";
import { allGenres, featuredGames, gamesByGenre, otherEcosystems, stellarSideGames, zkGamingWinners } from "@/lib/games/catalog";
import { genreLabel } from "@/lib/games/i18n";
import { playableWithoutWallet } from "@/lib/games/labels";
import type { GameManifest } from "@/lib/games/types";
import { getDictionary } from "@/lib/i18n";
import { isLocale } from "@/lib/i18n/config";

/**
 * Arma las secciones de la tienda sin repetir: en cada una van primero los
 * juegos que todavía no salieron más arriba. Sólo entran los del lado de
 * Stellar; los de otros ecosistemas tienen su propia sección al final.
 */
function storeSections() {
  const ofGenre = (genre: string) => stellarSideGames.filter((g) => g.genres.includes(genre));
  const seen = new Set<string>([...featuredGames, ...zkGamingWinners].map((g) => g.id));
  const fresh = (list: GameManifest[], limit: number) => {
    const sorted = [...list].sort((a, b) => Number(seen.has(a.id)) - Number(seen.has(b.id)));
    const row = sorted.slice(0, limit);
    row.forEach((g) => seen.add(g.id));
    return row;
  };
  return {
    noWallet: fresh(stellarSideGames.filter(playableWithoutWallet), 6),
    cards: fresh(ofGenre("Cartas"), 10),
    strategy: fresh(ofGenre("Estrategia"), 10),
    action: fresh(stellarSideGames.filter((g) => g.genres.some((x) => ["Arcade", "Peleas", "Shooter", "Plataformas"].includes(x))), 10),
    puzzle: fresh(ofGenre("Puzzle"), 10),
  };
}

export default async function StorePage({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) return null;
  const t = getDictionary(lang);
  const rows = storeSections();

  return (
    <div className="mx-auto max-w-[90rem]">
      <h1 className="title mb-5 text-[2rem]">{t.nav.discover}</h1>

      <HeroCarousel games={featuredGames} />

      <ContinuePlaying />

      {/* Lo que se puede abrir ya mismo, sin conectar nada. */}
      <section className="mt-9">
        <SectionHeader
          title={t.home.noWalletTitle}
          subtitle={t.home.noWalletSubtitle}
          href="/explorar?sin-wallet=1&ecosistema=stellar"
          hrefLabel={t.common.viewAll}
        />
        <GameRows games={rows.noWallet} columns />
      </section>

      <GameShelf title={t.home.podiumTitle} subtitle={t.home.podiumSubtitle} games={zkGamingWinners} ranked />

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

      <GameShelf title={t.home.rowCards} games={rows.cards} href="/explorar?genero=Cartas&ecosistema=stellar" />
      <GameShelf title={t.home.rowStrategy} games={rows.strategy} href="/explorar?genero=Estrategia&ecosistema=stellar" />
      <GameShelf title={t.home.rowAction} games={rows.action} href="/explorar?genero=Arcade&ecosistema=stellar" />
      <GameShelf title={t.home.rowPuzzle} games={rows.puzzle} href="/explorar?genero=Puzzle&ecosistema=stellar" />

      {/*
        Al final, lo de afuera: juegos web3 de otras cadenas, como ejemplos de
        lo que se está haciendo. Van separados del resto y cada uno dice en qué
        cadena corre.
      */}
      <GameShelf
        title={t.home.othersTitle}
        subtitle={t.home.othersSubtitle}
        games={otherEcosystems}
        href="/explorar?ecosistema=otros"
        showAll
      />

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
