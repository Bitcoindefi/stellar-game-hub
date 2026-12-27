import type { Metadata } from "next";
import { DailyHome } from "@/components/daily/DailyHome";
import { getDictionary } from "@/lib/i18n";
import { isLocale } from "@/lib/i18n/config";
import { localeAlternates } from "@/lib/i18n/metadata";

export async function generateMetadata({ params }: PageProps<"/[lang]/desafio">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = getDictionary(lang).daily;
  return { title: t.metaTitle, description: t.metaDescription, alternates: localeAlternates(lang, "/desafio") };
}

/** El Desafío diario: jugar, la tabla del día y qué garantiza el contrato. */
export default async function DailyPage({ params }: PageProps<"/[lang]/desafio">) {
  const { lang } = await params;
  if (!isLocale(lang)) return null;
  const t = getDictionary(lang).daily;

  return (
    <div className="mx-auto max-w-[72rem]">
      <h1 className="title text-[2rem]">{t.title}</h1>
      <p className="mt-2 max-w-[62ch] text-muted">{t.pitch}</p>
      <DailyHome />
    </div>
  );
}
