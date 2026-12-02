import type { Metadata } from "next";
import { Suspense } from "react";
import { CatalogBrowser } from "@/components/games/CatalogBrowser";
import { games } from "@/lib/games/catalog";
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
      <h1 className="title text-2xl sm:text-3xl">{t.title}</h1>
      <div className="mt-5">
        {/* El catálogo lee los filtros de la URL, que sólo existen en el pedido. */}
        <Suspense fallback={<p className="text-[0.8125rem] text-muted">{t.loading}</p>}>
          <CatalogBrowser />
        </Suspense>
      </div>
    </div>
  );
}
