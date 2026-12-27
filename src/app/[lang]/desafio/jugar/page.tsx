import type { Metadata } from "next";
import { DailyPlayer } from "@/components/daily/DailyPlayer";
import { getDictionary } from "@/lib/i18n";
import { isLocale } from "@/lib/i18n/config";

export async function generateMetadata({ params }: PageProps<"/[lang]/desafio/jugar">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return { title: getDictionary(lang).daily.metaTitle, robots: { index: false } };
}

/** El launcher con el tablero del día de cada cuenta. */
export default async function DailyPlayPage({ params }: PageProps<"/[lang]/desafio/jugar">) {
  const { lang } = await params;
  return isLocale(lang) ? <DailyPlayer /> : null;
}
