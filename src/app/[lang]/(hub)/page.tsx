import { Storefront } from "@/components/games/Storefront";
import { CommunityRow } from "@/components/studio/CommunityRow";
import { featuredRun } from "@/lib/daily/featured";
import { dailyGame } from "@/lib/daily/game";
import { isLocale } from "@/lib/i18n/config";
import { communityGames } from "@/lib/studio/community";

/** La portada (ver components/games/Storefront.tsx). */
export default async function StorePage({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) return null;
  const [featured, community] = await Promise.all([featuredRun(dailyGame?.id ?? "2048"), communityGames()]);
  return <Storefront featured={featured} community={<CommunityRow games={community} />} />;
}
