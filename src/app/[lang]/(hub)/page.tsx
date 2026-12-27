import { Storefront } from "@/components/games/Storefront";
import { isLocale } from "@/lib/i18n/config";

/** La portada (ver components/games/Storefront.tsx). */
export default async function StorePage({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) return null;
  return <Storefront />;
}
