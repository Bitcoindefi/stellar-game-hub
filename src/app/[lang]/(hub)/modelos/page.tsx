import type { Metadata } from "next";
import { ModelSearch } from "@/components/models/ModelSearch";
import { getDictionary } from "@/lib/i18n";
import { isLocale } from "@/lib/i18n/config";
import { localeAlternates } from "@/lib/i18n/metadata";
import { POLYFORK_LICENSE, POLYFORK_ORIGIN } from "@/lib/models/polyfork";

/** La línea de crédito que pide CC BY 4.0, con un modelo real de ejemplo. */
const CREDIT_EXAMPLE = "Pine Tree by Polyfork (https://polyfork.dev/asset/pine-tree-3ea075), CC BY 4.0";

export async function generateMetadata({ params }: PageProps<"/[lang]/modelos">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = getDictionary(lang).models;
  return {
    title: t.metaTitle,
    description: t.metaDescription,
    alternates: localeAlternates(lang, "/modelos"),
  };
}

/**
 * Modelos 3D para quien hace juegos: un buscador sobre el catálogo gratis de
 * Polyfork y, al costado, qué es Polyfork y qué permite su licencia.
 */
export default async function ModelsPage({ params }: PageProps<"/[lang]/modelos">) {
  const { lang } = await params;
  if (!isLocale(lang)) return null;
  const t = getDictionary(lang).models;

  return (
    <div className="mx-auto max-w-[90rem]">
      <h1 className="title text-[2rem]">{t.title}</h1>
      <p className="mt-2 max-w-[68ch] text-muted">
        {t.intro}{" "}
        <a href="#licencia" className="link">
          {t.licenseJump}
        </a>
      </p>

      <div className="mt-6 grid gap-x-10 gap-y-12 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <ModelSearch />

        <aside className="flex flex-col gap-8 text-sm">
          <section>
            <h2 className="heading text-base">{t.aboutTitle}</h2>
            <p className="mt-1.5 text-muted">{t.aboutBody}</p>
            <a href={POLYFORK_ORIGIN} target="_blank" rel="noopener" className="link mt-2 inline-block">
              {t.aboutLink}
            </a>
          </section>

          <section id="licencia" className="scroll-mt-24">
            <h2 className="heading text-base">{t.licenseTitle}</h2>
            <ul className="mt-2 flex list-disc flex-col gap-2 pl-4 text-muted marker:text-faint">
              {t.licenseItems.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <h3 className="heading mt-6 text-[0.9375rem]">{t.creditTitle}</h3>
            <p className="mt-1.5 text-muted">{t.creditBody}</p>
            <code className="mt-2 block rounded-(--radius-control) bg-surface-2 px-3 py-2 text-xs break-words text-text">
              {CREDIT_EXAMPLE}
            </code>
            <a href={POLYFORK_LICENSE} target="_blank" rel="noopener" className="link mt-3 inline-block">
              {t.licenseLink}
            </a>
          </section>
        </aside>
      </div>
    </div>
  );
}
