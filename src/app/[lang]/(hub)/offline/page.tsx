import type { Metadata } from "next";
import { Link } from "@/components/i18n/Link";
import { RetryButton } from "@/components/shell/RetryButton";
import { getDictionary } from "@/lib/i18n";
import { isLocale } from "@/lib/i18n/config";

export async function generateMetadata({ params }: PageProps<"/[lang]/offline">): Promise<Metadata> {
  const { lang } = await params;
  return { title: isLocale(lang) ? getDictionary(lang).offline.title : undefined, robots: { index: false } };
}

/** Lo que muestra el service worker cuando no hay red ni copia de la página. */
export default async function OfflinePage({ params }: PageProps<"/[lang]/offline">) {
  const { lang } = await params;
  if (!isLocale(lang)) return null;
  const t = getDictionary(lang);

  return (
    <div className="panel mx-auto mt-6 max-w-lg px-6 py-12 text-center">
      <h1 className="heading text-2xl">{t.offline.title}</h1>
      <p className="mx-auto mt-2 max-w-sm text-muted">{t.offline.body}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-2.5">
        <RetryButton />
        <Link href="/library" className="btn btn-secondary">
          {t.offline.library}
        </Link>
      </div>
    </div>
  );
}
