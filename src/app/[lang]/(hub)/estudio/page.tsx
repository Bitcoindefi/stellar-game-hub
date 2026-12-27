import type { Metadata } from "next";
import { MyGames } from "@/components/studio/MyGames";
import { StudioOff } from "@/components/studio/StudioOff";
import { getDictionary } from "@/lib/i18n";
import { isLocale } from "@/lib/i18n/config";
import { localeAlternates } from "@/lib/i18n/metadata";
import { STUDIO_ON } from "@/lib/stellar/studio";

export async function generateMetadata({ params }: PageProps<"/[lang]/estudio">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = getDictionary(lang).studio.mine;
  return { title: t.metaTitle, description: t.metaDescription, alternates: localeAlternates(lang, "/estudio") };
}

/** Los juegos que firmó esta cuenta: en qué están, versiones nuevas y retirar. */
export default async function StudioPage({ params }: PageProps<"/[lang]/estudio">) {
  const { lang } = await params;
  if (!isLocale(lang)) return null;
  const t = getDictionary(lang);
  return (
    <>
      <h1 className={STUDIO_ON ? "sr-only" : "title text-[clamp(2.25rem,4.6vw,4rem)]"}>{t.studio.mine.title}</h1>
      <p className="mt-2 text-[1.0625rem] text-muted">{t.studio.mine.lead}</p>
      {STUDIO_ON ? <MyGames /> : <StudioOff t={t} />}
    </>
  );
}
