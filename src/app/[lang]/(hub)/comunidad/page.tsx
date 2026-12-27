import type { Metadata } from "next";
import { YourGameHere } from "@/components/games/YourGameHere";
import { Link } from "@/components/i18n/Link";
import { CommunityList } from "@/components/studio/CommunityList";
import { StudioOff } from "@/components/studio/StudioOff";
import { getDictionary } from "@/lib/i18n";
import { isLocale } from "@/lib/i18n/config";
import { localeAlternates } from "@/lib/i18n/metadata";
import { STUDIO_ON } from "@/lib/stellar/studio";
import { communityGames } from "@/lib/studio/community";

export async function generateMetadata({ params }: PageProps<"/[lang]/comunidad">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = getDictionary(lang).studio.community;
  return { title: t.metaTitle, description: t.metaDescription, alternates: localeAlternates(lang, "/comunidad") };
}

/** Todos los juegos de la comunidad ya aprobados. */
export default async function CommunityPage({ params }: PageProps<"/[lang]/comunidad">) {
  const { lang } = await params;
  if (!isLocale(lang)) return null;
  const t = getDictionary(lang);
  const games = await communityGames();
  return (
    <>
      {/* Con la función andando, el título son las pestañas de la barra. */}
      <h1 className={STUDIO_ON ? "sr-only" : "title text-[clamp(2.25rem,4.6vw,4rem)]"}>{t.studio.community.title}</h1>
      <p className="mt-2 max-w-[62ch] text-[1.0625rem] text-muted">{t.studio.community.lead}</p>
      {STUDIO_ON ? (
        <>
          <p className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
            <Link href="/publicar" className="btn btn-primary">
              {t.studio.navPublish}
            </Link>
            <Link href="/publicar/reglas" className="link text-sm">
              {t.studio.community.rules}
            </Link>
          </p>
          {games.length === 0 ? (
            <div className="mt-8">
              <p className="heading text-2xl">{t.studio.row.empty}</p>
              <ul className="mt-5 grid grid-cols-2 gap-4 md:gap-6 lg:grid-cols-4">
                <li className="max-sm:col-span-2">
                  <YourGameHere />
                </li>
                {[0, 1, 2].map((i) => (
                  <li key={i} aria-hidden="true" className={`ventana aspect-video bg-hueco ${i === 2 ? "max-lg:hidden" : ""} ${i === 1 ? "sm:max-lg:hidden" : ""}`} />
                ))}
              </ul>
            </div>
          ) : (
            <div className="mt-6 lg:mt-8">
              <CommunityList games={games} />
            </div>
          )}
        </>
      ) : (
        <StudioOff t={t} />
      )}
    </>
  );
}
