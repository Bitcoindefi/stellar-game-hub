import type { Metadata } from "next";
import { Suspense } from "react";
import { CatalogBrowser } from "@/components/games/CatalogBrowser";
import { GameCard, GameGrid, GameRows, GameShelf } from "@/components/games/GameCard";
import { HeroCarousel } from "@/components/games/HeroCarousel";
import { Link } from "@/components/i18n/Link";
import { featuredGames, stellarWeb3Games, zkGamingWinners } from "@/lib/games/catalog";
import { getDictionary } from "@/lib/i18n";
import { isLocale } from "@/lib/i18n/config";
import { localeAlternates } from "@/lib/i18n/metadata";

const games = stellarWeb3Games;
const featured = featuredGames.filter((g) => games.includes(g));

export async function generateMetadata({ params }: PageProps<"/[lang]/web3">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = getDictionary(lang).web3;
  return {
    title: t.metaTitle,
    description: t.metaDescription(games.length),
    alternates: localeAlternates(lang, "/web3"),
  };
}

/**
 * La sección Web3 en Stellar: los juegos que tocan la cadena, aparte del resto
 * del catálogo. Arriba, qué significa y qué conviene saber; después los
 * destacados, el podio del hackathon de ZK y el catálogo con sus filtros de
 * wallet, red y gasto.
 */
export default async function Web3Page({ params }: PageProps<"/[lang]/web3">) {
  const { lang } = await params;
  if (!isLocale(lang)) return null;
  const dict = getDictionary(lang);
  const t = dict.web3;

  return (
    <div>
      <h1 className="sr-only">{t.title}</h1>
      <div className="mb-8 mt-3 grid gap-x-10 gap-y-3 text-muted lg:grid-cols-2">
        <p className="max-w-[62ch] text-[1.0625rem]">{t.intro}</p>
        <p className="max-w-[72ch] text-[0.9375rem]">{t.warning}</p>
      </div>

      <HeroCarousel games={featured} label={t.featuredLabel} />

      <GameShelf title={dict.home.podiumTitle} subtitle={dict.home.podiumSubtitle} games={zkGamingWinners} ranked compact />

      <section className="mt-14 md:mt-20">
        <h2 className="heading mb-5 text-[1.625rem] md:text-[2rem]">{t.catalogTitle}</h2>
        {/*
          El catálogo lee los filtros de la URL, que sólo existen en el pedido.
          Mientras tanto (y para quien no corre JavaScript, como un buscador)
          el HTML ya trae la lista completa, sin filtrar.
        */}
        <Suspense fallback={<FullCatalog label={dict.explore.count(games.length, games.length)} />}>
          <CatalogBrowser variant="web3" />
        </Suspense>
      </section>

      <p className="mt-14 text-muted">
        {t.othersHint}{" "}
        <Link href="/web3/otras-cadenas" className="link">
          {t.othersLink}
        </Link>
      </p>
    </div>
  );
}

function FullCatalog({ label }: { label: string }) {
  return (
    <div>
      <p className="text-[0.8125rem] text-muted">{label}</p>
      <div className="mt-1 sm:hidden">
        <GameRows games={games} compact />
      </div>
      <div className="mt-4 hidden sm:block">
        <GameGrid>
          {games.map((g) => (
            <li key={g.id}>
              <GameCard game={g} compact />
            </li>
          ))}
        </GameGrid>
      </div>
    </div>
  );
}
