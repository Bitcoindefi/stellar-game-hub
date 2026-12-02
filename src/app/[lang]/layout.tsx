import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { notFound } from "next/navigation";
import { AuthProvider } from "@/components/auth/AuthProvider";
import { I18nProvider } from "@/components/i18n/I18nProvider";
import { ServiceWorker } from "@/components/shell/ServiceWorker";
import { getDictionary } from "@/lib/i18n";
import { isLocale, LOCALES } from "@/lib/i18n/config";
import { localeAlternates } from "@/lib/i18n/metadata";
import { SITE_IMAGE, SITE_URL } from "@/lib/site";
import "../globals.css";

// Fuente self-hosteada (ver src/app/fonts/README.md): el build no depende de
// ningún servicio externo.
const ui = localFont({
  src: "../fonts/inter-latin.woff2",
  variable: "--font-ui",
  weight: "100 900",
  display: "swap",
});

export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = getDictionary(lang);
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: t.site.title, template: `%s | ${t.site.name}` },
    description: t.site.description,
    applicationName: t.site.name,
    keywords: t.site.keywords,
    alternates: localeAlternates(lang, "/"),
    openGraph: {
      type: "website",
      siteName: t.site.name,
      locale: t.ogLocale,
      url: `/${lang}`,
      title: t.site.title,
      description: t.site.description,
      images: [SITE_IMAGE],
    },
    twitter: { card: "summary_large_image" },
    appleWebApp: { capable: true, title: "Game Hub", statusBarStyle: "black-translucent" },
  };
}

export const viewport: Viewport = {
  themeColor: "#101013",
  colorScheme: "dark",
  viewportFit: "cover",
};

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();

  return (
    <html lang={lang} className={`${ui.variable} h-full antialiased`}>
      <body className="min-h-full">
        <I18nProvider lang={lang}>
          <AuthProvider>{children}</AuthProvider>
        </I18nProvider>
        <ServiceWorker />
      </body>
    </html>
  );
}
