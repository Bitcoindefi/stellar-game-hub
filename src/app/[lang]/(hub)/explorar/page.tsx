import type { Metadata } from "next";
import { Suspense } from "react";
import { CatalogBrowser } from "@/components/games/CatalogBrowser";
import { GameCard, GameGrid, GameRows } from "@/components/games/GameCard";
import { Link } from "@/components/i18n/Link";
import { stellarSideGames as games } from "@/lib/games/catalog";
import { getDictionary } from "@/lib/i18n";
import { isLocale } from "@/lib/i18n/config";
import { localeAlternates } from "@/lib/i18n/metadata";

export async function generateMetadata({ params }: PageProps<"/[lang]/explorar">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = getDictionary(lang).explore;
  return {
    title: t.metaTitle,
    description: t.metaDescription(games.length),
    alternates: localeAlternates(lang, "/explorar"),
  };
}

export default async function ExplorePage({ params }: PageProps<"/[lang]/explorar">) {
  const { lang } = await params;
  if (!isLocale(lang)) return null;
  const t = getDictionary(lang).explore;

  return (
    <div className="mx-auto max-w-[90rem]">
      <h1 className="title text-[2rem]">{t.title}</h1>
      <div className="mt-5">
        {/*
          El catálogo lee los filtros de la URL, que sólo existen en el pedido.
          Mientras tanto (y para quien no corre JavaScript, como un buscador)
          el HTML ya trae la lista completa, sin filtrar.
        */}
        <Suspense fallback={<FullCatalog label={t.count(games.length, games.length)} />}>
          <CatalogBrowser />
        </Suspense>
      </div>
      <p className="mt-10 border-t border-line pt-5 text-sm text-muted">
        {t.othersHint}{" "}
        <Link href="/otros-ecosistemas" className="link">
          {t.othersLink}
        </Link>
      </p>
    </div>
  );
}

/** El catálogo entero, tal como se ve sin ningún filtro. */
function FullCatalog({ label }: { label: string }) {
  return (
    <div>
      <p className="text-[0.8125rem] text-muted">{label}</p>
      <div className="mt-1 sm:hidden">
        <GameRows games={games} />
      </div>
      <div className="mt-4 hidden sm:block">
        <GameGrid dense>
          {games.map((g) => (
            <li key={g.id}>
              <GameCard game={g} />
            </li>
          ))}
        </GameGrid>
      </div>
    </div>
  );
}
