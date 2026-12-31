import type { Metadata } from "next";
import { DailyGame } from "@/components/daily/DailyGame";
import { DailyPlayer } from "@/components/daily/DailyPlayer";
import { getDictionary } from "@/lib/i18n";
import { isLocale } from "@/lib/i18n/config";

export async function generateMetadata({ params }: PageProps<"/[lang]/desafio/apagon/jugar">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return { title: getDictionary(lang).daily.apagon.metaTitle, robots: { index: false } };
}

/** El launcher con el edificio del día de cada cuenta. */
export default async function DailyApagonPlayPage({ params }: PageProps<"/[lang]/desafio/apagon/jugar">) {
  const { lang } = await params;
  if (!isLocale(lang)) return null;
  return (
    <DailyGame id="apagon">
      <DailyPlayer />
    </DailyGame>
  );
}
