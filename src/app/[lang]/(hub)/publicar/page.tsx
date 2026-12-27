import type { Metadata } from "next";
import { Suspense } from "react";
import { PublishForm } from "@/components/studio/PublishForm";
import { StudioOff } from "@/components/studio/StudioOff";
import { getDictionary } from "@/lib/i18n";
import { isLocale } from "@/lib/i18n/config";
import { localeAlternates } from "@/lib/i18n/metadata";
import { STUDIO_ON } from "@/lib/stellar/studio";

export async function generateMetadata({ params }: PageProps<"/[lang]/publicar">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = getDictionary(lang).studio.publish;
  return { title: t.metaTitle, description: t.metaDescription, alternates: localeAlternates(lang, "/publicar") };
}

/** Subir un juego propio: el archivo, la ficha, las reglas y una firma. */
export default async function PublishPage({ params }: PageProps<"/[lang]/publicar">) {
  const { lang } = await params;
  if (!isLocale(lang)) return null;
  const t = getDictionary(lang);
  return (
    <div className="mx-auto max-w-[72rem]">
      {STUDIO_ON ? (
        <Suspense fallback={<h1 className="title text-[2rem]">{t.studio.publish.title}</h1>}>
          <PublishForm />
        </Suspense>
      ) : (
        <>
          <h1 className="title text-[2rem]">{t.studio.publish.title}</h1>
          <p className="mt-2 max-w-[62ch] text-muted">{t.studio.publish.lead}</p>
          <StudioOff t={t} />
        </>
      )}
    </div>
  );
}
