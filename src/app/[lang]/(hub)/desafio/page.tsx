import type { Metadata } from "next";
import { DailyScreen, dailyMetadata } from "@/components/daily/DailyScreen";
import { dailyGame } from "@/lib/daily/game";
import { isLocale } from "@/lib/i18n/config";

const GAME = dailyGame?.id ?? "2048";

export async function generateMetadata({ params }: PageProps<"/[lang]/desafio">): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? dailyMetadata(lang, GAME) : {};
}

/** El Desafío diario del juego principal. */
export default async function DailyPage({ params }: PageProps<"/[lang]/desafio">) {
  const { lang } = await params;
  return isLocale(lang) ? <DailyScreen lang={lang} gameId={GAME} /> : null;
}
