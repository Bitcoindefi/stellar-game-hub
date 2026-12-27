import { Storefront } from "@/components/games/Storefront";
import { CommunityRow } from "@/components/studio/CommunityRow";
import { isLocale } from "@/lib/i18n/config";
import { communityGames } from "@/lib/studio/community";

/** La portada (ver components/games/Storefront.tsx). */
export default async function StorePage({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) return null;
  return <Storefront community={<CommunityRow games={await communityGames()} />} />;
}
