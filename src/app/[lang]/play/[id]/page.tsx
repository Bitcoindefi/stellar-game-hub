import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GamePlayer } from "@/components/play/GamePlayer";
import { games } from "@/lib/games/catalog";
import { playGame, playMetadata } from "@/lib/games/play-page";
import { isLocale } from "@/lib/i18n/config";

export function generateStaticParams() {
  return games.map((g) => ({ id: g.id }));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/play/[id]">): Promise<Metadata> {
  const { lang, id } = await params;
  if (!isLocale(lang)) return {};
  return playMetadata(id, lang);
}

export default async function PlayPage({ params }: PageProps<"/[lang]/play/[id]">) {
  const { lang, id } = await params;
  const game = isLocale(lang) ? playGame(id, lang) : undefined;
  if (!game) notFound();
  // La `key`: de un juego se pasa a otro sin salir de esta página, y cada uno arranca de cero.
  return <GamePlayer key={game.id} game={game} />;
}
