import type { Metadata } from "next";
import { Link } from "@/components/i18n/Link";
import {
  RESOURCE_COUNT,
  RESOURCE_SOURCES,
  groupedResources,
  resourceHost,
} from "@/lib/gamedev/resources";
import { RESOURCE_USES } from "@/lib/gamedev/uses";
import { getDictionary } from "@/lib/i18n";
import { isLocale } from "@/lib/i18n/config";
import { localeAlternates } from "@/lib/i18n/metadata";
import { REPO_URL } from "@/lib/site";

/** La guía larga en el repo, con el "cómo usar cada recurso" para juegos del hub. */
const GUIDE_URL = `${REPO_URL}/blob/main/docs/recursos-para-crear-juegos.md`;

export async function generateMetadata({ params }: PageProps<"/[lang]/recursos">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = getDictionary(lang).resources;
  return {
    title: t.metaTitle,
    description: t.metaDescription,
    alternates: localeAlternates(lang, "/recursos"),
  };
}

/**
 * Recursos de desarrollo de juegos para quien hace juegos para el hub, agrupados
 * por etapa, cada uno con para qué sirve y un link a la fuente. Los datos salen
 * de `src/lib/gamedev`, los mismos que reparte el servidor MCP.
 */
export default async function ResourcesPage({ params }: PageProps<"/[lang]/recursos">) {
  const { lang } = await params;
  if (!isLocale(lang)) return null;
  const t = getDictionary(lang).resources;
  const groups = groupedResources();

  return (
    <div>
      <h1 className="sr-only">{t.title}</h1>
      <p className="mt-2 max-w-[68ch] text-muted">{t.intro}</p>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        <span className="text-muted">{t.count(RESOURCE_COUNT)}</span>
        <a href={GUIDE_URL} target="_blank" rel="noopener" className="link">
          {t.guideCta}
        </a>
        <Link href="/crear" className="link">
          {t.agentCta}
        </Link>
      </div>

      <div className="mt-10 flex flex-col gap-12">
        {groups.map(({ category, items }) => {
          const label = t.categories[category];
          return (
            <section key={category}>
              <h2 className="heading text-[1.375rem]">{label.title}</h2>
              <p className="mt-1 max-w-[68ch] text-sm text-muted">{label.body}</p>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((r) => (
                  <li key={r.id}>
                    <a
                      href={r.url}
                      target="_blank"
                      rel="noopener"
                      aria-label={t.openLabel(r.name)}
                      className="group flex h-full items-start justify-between gap-3 rounded-(--radius-panel) bg-surface p-4 transition-colors duration-[var(--tap-fast)] ease-(--ease-out) hover:bg-surface-2"
                    >
                      <span className="min-w-0">
                        <span className="heading block text-base text-text">{r.name}</span>
                        <span className="mt-0.5 block truncate text-[0.8125rem] text-muted">
                          {resourceHost(r.url)}
                          {r.badge && <span className="font-semibold">{` · ${t.badges[r.badge]}`}</span>}
                        </span>
                        <span className="mt-2 block text-sm text-text">{RESOURCE_USES[r.id][lang]}</span>
                        {r.mcp && <span className="mt-2 block text-[0.8125rem] font-semibold text-muted">{t.mcpLabel}</span>}
                      </span>
                      <ExternalIcon />
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      <section className="mt-14 max-w-[68ch]">
        <h2 className="heading text-base">{t.sourcesTitle}</h2>
        <p className="mt-1.5 text-sm text-muted">{t.sourcesBody}</p>
        <ul className="mt-3 flex flex-col gap-2 text-sm">
          {Object.values(RESOURCE_SOURCES).map((s) => (
            <li key={s.handle}>
              <a href={s.url} target="_blank" rel="noopener" className="link">
                {t.sourceCredit(s.handle)}
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function ExternalIcon() {
  return (
    <svg
      aria-hidden="true"
      className="mt-0.5 shrink-0 text-faint transition-colors duration-[var(--tap-fast)] ease-(--ease-out) group-hover:text-muted"
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M7 17 17 7M9 7h8v8" />
    </svg>
  );
}
