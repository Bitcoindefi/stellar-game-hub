import { Storefront } from "@/components/games/Storefront";
import { JamStrip } from "@/components/jams/JamStrip";
import { CommunityRow } from "@/components/studio/CommunityRow";
import { featuredRun } from "@/lib/daily/featured";
import { dailyGame } from "@/lib/daily/game";
import { isLocale } from "@/lib/i18n/config";
import { jamsClock } from "@/lib/jams/clock";
import { communityGames } from "@/lib/studio/community";

/** La portada (ver components/games/Storefront.tsx). */
export default async function StorePage({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) return null;
  const [featured, community, clock] = await Promise.all([featuredRun(dailyGame?.id ?? "2048"), communityGames(), jamsClock()]);
  return <Storefront featured={featured} community={<CommunityRow games={community} />} jams={<JamStrip clock={clock} />} />;
}
