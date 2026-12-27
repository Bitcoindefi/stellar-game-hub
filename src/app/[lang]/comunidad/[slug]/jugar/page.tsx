import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GamePlayer } from "@/components/play/GamePlayer";
import { localize } from "@/lib/games/i18n";
import { getDictionary } from "@/lib/i18n";
import { isLocale } from "@/lib/i18n/config";
import { communityGame, communityGames } from "@/lib/studio/community";

/** El launcher de un juego de la comunidad. Se llega por `/play/c-<nombre>` (ver src/proxy.ts). */
export async function generateStaticParams() {
  const games = await communityGames();
  return games.length > 0 ? games.map((g) => ({ slug: g.community!.slug })) : [{ slug: "_" }];
}

/** Uno recién aprobado no estaba en el último build: la primera visita espera a que se arme su página. */
export const instant = false;

export async function generateMetadata({ params }: PageProps<"/[lang]/comunidad/[slug]/jugar">): Promise<Metadata> {
  const { lang, slug } = await params;
  const game = isLocale(lang) ? await communityGame(slug) : null;
  if (!game || !isLocale(lang)) return {};
  return { title: getDictionary(lang).play.metaTitle(game.title), robots: { index: false }, alternates: { canonical: `/${lang}/games/${game.id}` } };
}

export default async function CommunityPlayPage({ params }: PageProps<"/[lang]/comunidad/[slug]/jugar">) {
  const { lang, slug } = await params;
  const game = isLocale(lang) ? await communityGame(slug) : null;
  if (!game || !isLocale(lang)) notFound();
  return <GamePlayer game={localize(game, lang)} />;
}
