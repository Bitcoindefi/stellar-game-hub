import type { MetadataRoute } from "next";
import { games } from "@/lib/games/catalog";
import { primaryImage } from "@/lib/games/screens";
import { LOCALES, localePath } from "@/lib/i18n/config";
import { SITE_URL } from "@/lib/site";

/** Una entrada por página y por idioma, cada una con sus alternativas (hreflang). */
export default function sitemap(): MetadataRoute.Sitemap {
  const pages: { path: string; priority: number; changeFrequency: "weekly" | "monthly"; lastModified?: string; image?: string | null }[] = [
    { path: "/", priority: 1, changeFrequency: "weekly" },
    { path: "/explorar", priority: 0.8, changeFrequency: "weekly" },
    { path: "/ranking", priority: 0.6, changeFrequency: "weekly" },
    { path: "/web3", priority: 0.6, changeFrequency: "weekly" },
    { path: "/web3/otras-cadenas", priority: 0.5, changeFrequency: "weekly" },
    { path: "/modelos", priority: 0.5, changeFrequency: "weekly" },
    ...games.map((game) => ({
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
