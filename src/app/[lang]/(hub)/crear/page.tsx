import type { Metadata } from "next";
import { ConnectAgent } from "@/components/create/ConnectAgent";
import { PromptBuilder } from "@/components/create/PromptBuilder";
import { Link } from "@/components/i18n/Link";
import { STARTER_DIR } from "@/lib/agents/prompt";
import { dailyGame } from "@/lib/daily/game";
import { RESOURCE_COUNT } from "@/lib/gamedev/resources";
import { getDictionary } from "@/lib/i18n";
import { isLocale } from "@/lib/i18n/config";
import { localeAlternates } from "@/lib/i18n/metadata";

export async function generateMetadata({ params }: PageProps<"/[lang]/crear">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = getDictionary(lang).create;
  return { title: t.metaTitle, description: t.metaDescription, alternates: localeAlternates(lang, "/crear") };
}

/**
 * Hacer un juego con un agente: el pedido para copiar, cómo conectarle el servidor
 * MCP del hub (src/app/mcp), qué recibe y cómo llega el juego a la tienda.
 */
export default async function CreatePage({ params }: PageProps<"/[lang]/crear">) {
  const { lang } = await params;
  if (!isLocale(lang)) return null;
  const t = getDictionary(lang).create;
  const { guide, directory, models, characters, starter, check, stellar } = t.gets;
  const gets = [
    { ...guide, link: null },
    { ...directory, title: directory.title(RESOURCE_COUNT), link: <Link href="/recursos" className="link">{directory.link}</Link> },
    { ...models, link: <Link href="/modelos" className="link">{models.link}</Link> },
    { ...characters, link: <a href="https://opengame.io/gcd" target="_blank" rel="noopener" className="link">{characters.link}</a> },
    { ...starter, link: <a href={`/${STARTER_DIR}/index.html?lang=${lang}`} target="_blank" rel="noopener" className="link">{starter.link}</a> },
    { ...check, link: null },
    { ...stellar, link: dailyGame ? <Link href="/desafio" className="link">{stellar.link}</Link> : null },
  ];

  return (
    <div>
      <h1 className="sr-only">{t.title}</h1>
      <p className="mt-2 max-w-[62ch] text-muted">{t.lead}</p>

      <div className="mt-10">
        <PromptBuilder />
      </div>

      <section aria-labelledby="conectar" className="mt-16 md:mt-20">
        <h2 id="conectar" className="title text-[2rem] md:text-[2.5rem]">
          {t.connectTitle}
        </h2>
        <p className="mt-2.5 max-w-[62ch] text-muted">{t.connectBody}</p>
        <ConnectAgent />
      </section>

      <section aria-labelledby="recibe" className="mt-16 md:mt-20">
        <h2 id="recibe" className="title text-[2rem] md:text-[2.5rem]">
          {t.getsTitle}
        </h2>
        <dl className="mt-6 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
          {gets.map(({ title, body, link }) => (
            <div key={title}>
              <dt className="heading text-[1.1875rem]">{title}</dt>
              <dd className="mt-1.5 max-w-[42ch] text-muted">
                {body}
                {link && <span className="mt-1.5 block">{link}</span>}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="despues" className="mt-16 md:mt-20">
        <h2 id="despues" className="title text-[2rem] md:text-[2.5rem]">
          {t.thenTitle}
        </h2>
        <ol className="mt-6 grid gap-x-10 gap-y-7 md:grid-cols-3">
          {t.then.map(({ title, body }, i) => (
            <li key={title}>
              <span className="cifra text-[2.75rem]" aria-hidden="true">
                {i + 1}
              </span>
              <h3 className="heading mt-1 text-[1.1875rem]">{title}</h3>
              <p className="mt-1.5 max-w-[42ch] text-muted">{body}</p>
            </li>
          ))}
        </ol>
        <Link href="/publicar" className="btn btn-secondary mt-7">
          {t.publishLink}
        </Link>
      </section>
    </div>
  );
}
