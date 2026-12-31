import type { Metadata } from "next";
import { DailyScreen, dailyMetadata } from "@/components/daily/DailyScreen";
import { isLocale } from "@/lib/i18n/config";

export async function generateMetadata({ params }: PageProps<"/[lang]/desafio/apagon">): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? dailyMetadata(lang, "apagon") : {};
}

/** El Desafío diario de Apagón. */
export default async function DailyApagonPage({ params }: PageProps<"/[lang]/desafio/apagon">) {
  const { lang } = await params;
  return isLocale(lang) ? <DailyScreen lang={lang} gameId="apagon" /> : null;
}
