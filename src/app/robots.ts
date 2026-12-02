import type { MetadataRoute } from "next";
import { LOCALES } from "@/lib/i18n/config";
import { SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // El launcher, la API y las pantallas personales no aportan a un buscador.
      disallow: ["/api/", ...LOCALES.flatMap((lang) => ["play/", "profile", "library", "offline"].map((path) => `/${lang}/${path}`))],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
