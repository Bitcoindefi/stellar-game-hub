import type { Metadata } from "next";
import { Link } from "@/components/i18n/Link";
import { JamBoard } from "@/components/jams/JamBoard";
import { getDictionary } from "@/lib/i18n";
import { isLocale } from "@/lib/i18n/config";
import { localeAlternates } from "@/lib/i18n/metadata";
import { jamsClock } from "@/lib/jams/clock";
import { REPO_URL } from "@/lib/site";

export async function generateMetadata({ params }: PageProps<"/[lang]/jams">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = getDictionary(lang).jams;
  return { title: t.metaTitle, description: t.metaDescription, alternates: localeAlternates(lang, "/jams") };
}

/** Game jams y hackathons donde presentar un juego (ver src/lib/jams). */
export default async function JamsPage({ params }: PageProps<"/[lang]/jams">) {
  const { lang } = await params;
  if (!isLocale(lang)) return null;
  const t = getDictionary(lang).jams;
  const clock = await jamsClock();

  return (
    <div>
      <h1 className="sr-only">{t.title}</h1>
      <p className="mt-2 max-w-[68ch] text-muted">{t.intro}</p>
      <JamBoard clock={clock} />
      <p className="mt-14 max-w-[68ch] text-muted">
        {t.missing}{" "}
        <a href={`${REPO_URL}/issues`} target="_blank" rel="noopener" className="link">
          {t.suggest}
        </a>
        . {t.start}{" "}
        <Link href="/crear" className="link">
          {t.startLink}
        </Link>
        .
      </p>
    </div>
  );
}
