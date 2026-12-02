import type { MetadataRoute } from "next";
import { games } from "@/lib/games/catalog";
import { primaryImage } from "@/lib/games/screens";
import { SITE_URL } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: SITE_URL, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/explorar`, changeFrequency: "weekly", priority: 0.8 },
    ...games.map((game) => {
      const image = primaryImage(game);
      return {
        url: `${SITE_URL}/games/${game.id}`,
        changeFrequency: "monthly" as const,
        priority: 0.7,
        ...(game.releasedAt ? { lastModified: game.releasedAt } : {}),
        ...(image ? { images: [image.startsWith("http") ? image : `${SITE_URL}${image}`] } : {}),
      };
    }),
  ];
}
