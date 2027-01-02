import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { dailyGames, dailyHref } from "@/lib/daily/game";
import { games } from "@/lib/games/catalog";
import { primaryImage } from "@/lib/games/screens";
import { LOCALES, localePath } from "@/lib/i18n/config";
import { SITE_URL } from "@/lib/site";
import { STUDIO_ON } from "@/lib/stellar/studio";
import { communityGames } from "@/lib/studio/community";
import { removedGameIds } from "@/lib/takedowns/store";

/**
 * Una entrada por página y por idioma, cada una con sus alternativas
 * (hreflang). Se arma en cada pedido para dejar afuera, sin redeploy, los
 * juegos dados de baja (ver src/lib/takedowns).
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const removed = await removedGameIds();
  const community = await communityGames();
  const pages: { path: string; priority: number; changeFrequency: "weekly" | "monthly"; lastModified?: string; image?: string | null }[] = [
    { path: "/", priority: 1, changeFrequency: "weekly" },
    { path: "/explorar", priority: 0.8, changeFrequency: "weekly" },
    { path: "/ranking", priority: 0.6, changeFrequency: "weekly" },
    ...dailyGames.map((game) => ({ path: dailyHref(game.id), priority: 0.8, changeFrequency: "weekly" as const })),
    { path: "/web3", priority: 0.6, changeFrequency: "weekly" },
    { path: "/web3/otras-cadenas", priority: 0.5, changeFrequency: "weekly" },
    { path: "/crear", priority: 0.7, changeFrequency: "weekly" },
    { path: "/modelos", priority: 0.5, changeFrequency: "weekly" },
    { path: "/recursos", priority: 0.4, changeFrequency: "monthly" },
    { path: "/jams", priority: 0.6, changeFrequency: "weekly" },
    { path: "/creditos", priority: 0.3, changeFrequency: "monthly" },
    { path: "/legal/takedown", priority: 0.2, changeFrequency: "monthly" },
    { path: "/publicar/reglas", priority: 0.3, changeFrequency: "monthly" },
    ...(STUDIO_ON ? ["/comunidad", "/publicar"].map((path) => ({ path, priority: 0.6, changeFrequency: "weekly" as const })) : []),
    ...[...games, ...community]
      .filter((game) => !removed.has(game.id))
      .map((game) => ({
        path: `/games/${game.id}`,
        priority: 0.7,
        changeFrequency: "monthly" as const,
        lastModified: game.releasedAt,
        image: primaryImage(game),
      })),
  ];

  return pages.flatMap(({ path, image, lastModified, ...rest }) =>
    LOCALES.map((lang) => ({
      url: `${SITE_URL}${localePath(lang, path)}`,
      ...rest,
      ...(lastModified ? { lastModified } : {}),
      ...(image ? { images: [image.startsWith("http") ? image : `${SITE_URL}${image}`] } : {}),
      alternates: {
        languages: Object.fromEntries(LOCALES.map((code) => [code, `${SITE_URL}${localePath(code, path)}`])),
      },
    })),
  );
}
