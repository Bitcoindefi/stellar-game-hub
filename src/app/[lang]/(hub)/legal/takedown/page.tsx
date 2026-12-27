import type { Metadata } from "next";
import { Suspense } from "react";
import { Link } from "@/components/i18n/Link";
import { ContactButton, TakedownContact } from "@/components/legal/TakedownContact";
import { getDictionary } from "@/lib/i18n";
import { isLocale } from "@/lib/i18n/config";
import { localeAlternates } from "@/lib/i18n/metadata";

export async function generateMetadata({ params }: PageProps<"/[lang]/legal/takedown">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = getDictionary(lang).takedown;
  return { title: t.metaTitle, description: t.metaDescription, alternates: localeAlternates(lang, "/legal/takedown") };
}

/**
 * Cómo pedir que se saque un juego: qué tiene que decir el aviso, a dónde se
 * manda y qué pasa después, con el plazo de 72 horas. La baja en sí se hace
 * con scripts/takedown.ts y no necesita redeploy.
 */
export default async function TakedownPage({ params }: PageProps<"/[lang]/legal/takedown">) {
  const { lang } = await params;
  if (!isLocale(lang)) return null;
  const t = getDictionary(lang).takedown;

  return (
    <div className="mx-auto max-w-[52rem]">
      <h1 className="title text-[2.75rem] md:text-[4rem]">{t.title}</h1>
      <p className="mt-2 max-w-[64ch] text-muted">{t.intro}</p>

      <section aria-labelledby="que-incluir" className="mt-9">
        <h2 id="que-incluir" className="heading text-[1.625rem]">
          {t.whatTitle}
        </h2>
        <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-[0.9375rem]">
          {t.whatItems.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="como-mandarlo" className="mt-9">
        <h2 id="como-mandarlo" className="heading text-[1.625rem]">
          {t.sendTitle}
        </h2>
        <Suspense fallback={<ContactButton gameId={null} />}>
          <TakedownContact />
        </Suspense>
      </section>

      <section aria-labelledby="despues" className="mt-9">
        <h2 id="despues" className="heading text-[1.625rem]">
          {t.afterTitle}
        </h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[0.9375rem]">
          {t.afterItems.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="si-sacamos" className="mt-9 grid gap-6 md:grid-cols-2">
        <div>
          <h2 id="si-sacamos" className="heading text-[1.625rem]">
            {t.counterTitle}
          </h2>
          <p className="mt-1.5 text-sm text-muted">{t.counterBody}</p>
        </div>
        <div>
          <h2 className="heading text-[1.625rem]">{t.otherTitle}</h2>
          <p className="mt-1.5 text-sm text-muted">{t.otherBody}</p>
        </div>
      </section>

      <p className="mt-10 text-sm text-muted">
        <Link href="/creditos" className="link">
          {t.creditsLink}
        </Link>
      </p>
    </div>
  );
}
