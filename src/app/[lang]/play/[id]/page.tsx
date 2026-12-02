import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GamePlayer } from "@/components/play/GamePlayer";
import { games, getGame } from "@/lib/games/catalog";
import { getDictionary } from "@/lib/i18n";
import { isLocale } from "@/lib/i18n/config";

export function generateStaticParams() {
  return games.map((g) => ({ id: g.id }));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/play/[id]">): Promise<Metadata> {
  const { lang, id } = await params;
  const game = getGame(id);
  if (!game || !isLocale(lang)) return {};
  // El launcher no se indexa: la página pública de cada juego es su ficha.
  return {
    title: getDictionary(lang).play.metaTitle(game.title),
    robots: { index: false },
    alternates: { canonical: `/${lang}/games/${game.id}` },
  };
}

export default async function PlayPage({ params }: PageProps<"/[lang]/play/[id]">) {
  const { id } = await params;
  const game = getGame(id);
  if (!game) notFound();
  return <GamePlayer game={game} />;
}
