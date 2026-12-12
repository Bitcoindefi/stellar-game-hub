import type { Metadata } from "next";
import { Suspense } from "react";
import { RankingBrowser } from "@/components/rankings/RankingBrowser";
import { getDictionary } from "@/lib/i18n";
import { isLocale } from "@/lib/i18n/config";
import { localeAlternates } from "@/lib/i18n/metadata";

export async function generateMetadata({ params }: PageProps<"/[lang]/ranking">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = getDictionary(lang).ranking;
  return {
    title: t.metaTitle,
    description: t.metaDescription,
    alternates: localeAlternates(lang, "/ranking"),
  };
}

/** Tablas de posiciones: general, por categoría y por juego. */
export default async function RankingPage({ params }: PageProps<"/[lang]/ranking">) {
  const { lang } = await params;
  if (!isLocale(lang)) return null;
  const t = getDictionary(lang).ranking;

  return (
    <div className="mx-auto max-w-[72rem]">
      <h1 className="title text-[2rem]">{t.title}</h1>
      <p className="mt-2 max-w-[68ch] text-muted">{t.intro}</p>
      <div className="mt-6">
        {/* Qué ranking se ve sale de la URL, que sólo existe en el pedido. */}
        <Suspense fallback={<p className="text-sm text-muted">{t.loading}</p>}>
          <RankingBrowser />
        </Suspense>
      </div>
    </div>
  );
}
