import type { Metadata } from "next";
import { Link } from "@/components/i18n/Link";
import { getDictionary } from "@/lib/i18n";
import { isLocale } from "@/lib/i18n/config";
import { localeAlternates } from "@/lib/i18n/metadata";
import { RULES } from "@/lib/studio/rules";
import { RULES_DRAFT, RULES_VERSION } from "@/lib/studio/rules-version";

export async function generateMetadata({ params }: PageProps<"/[lang]/publicar/reglas">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = getDictionary(lang).studio.rules;
  return { title: t.metaTitle, description: t.metaDescription, alternates: localeAlternates(lang, "/publicar/reglas") };
}

/** Las reglas para publicar. El texto está en src/lib/studio/rules.ts. */
export default async function RulesPage({ params }: PageProps<"/[lang]/publicar/reglas">) {
  const { lang } = await params;
  if (!isLocale(lang)) return null;
  const t = getDictionary(lang).studio.rules;
  const rules = RULES[lang];
  return (
    <div className="max-w-[52rem]">
      {RULES_DRAFT && (
        <p role="note" className="mb-6 rounded-(--radius-control) bg-surface px-4 py-3 text-sm">
          {t.draft}
        </p>
      )}
      <h1 className="title text-[2rem] md:text-[2.75rem]">{rules.title}</h1>
      <p className="mt-2 max-w-[64ch] text-muted">{rules.intro}</p>
      {rules.sections.map((section) => (
        <section key={section.title} className="mt-10">
          <h2 className="heading text-2xl">{section.title}</h2>
          <ul className="mt-3 max-w-[70ch] list-disc space-y-2 pl-5">
            {section.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      ))}
      <p className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-muted">
        {t.version(RULES_VERSION)}
        <Link href="/publicar" className="link">
          {t.back}
        </Link>
      </p>
    </div>
  );
}
