import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GamePlayer } from "@/components/play/GamePlayer";
import { games, getGame } from "@/lib/games/catalog";

export function generateStaticParams() {
  return games.map((g) => ({ id: g.id }));
}

export async function generateMetadata({ params }: PageProps<"/play/[id]">): Promise<Metadata> {
  const { id } = await params;
  const game = getGame(id);
  return game ? { title: `Jugando ${game.title}` } : {};
}

export default async function PlayPage({ params }: PageProps<"/play/[id]">) {
  const { id } = await params;
  const game = getGame(id);
  if (!game) notFound();
  return <GamePlayer game={game} />;
}
