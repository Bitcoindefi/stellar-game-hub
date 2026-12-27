import type { Metadata } from "next";
import { GameCard, GameGrid, GameRows } from "@/components/games/GameCard";
import { HideIfRemoved } from "@/components/games/HideIfRemoved";
import { Link } from "@/components/i18n/Link";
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
    <div className="mx-auto max-w-[90rem]">
      <h1 className="title text-[2rem]">{t.studio.community.title}</h1>
      <p className="mt-2 max-w-[66ch] text-muted">{t.studio.community.lead}</p>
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
            <p className="mt-9 text-muted">{t.studio.row.empty}</p>
          ) : (
            <>
              <div className="mt-6 lg:hidden">
                <GameRows games={games} />
              </div>
              <div className="mt-9 hidden lg:block">
                <GameGrid>
                  {games.map((game) => (
                    <HideIfRemoved key={game.id} id={game.id}>
                      <li>
                        <GameCard game={game} />
                      </li>
                    </HideIfRemoved>
                  ))}
                </GameGrid>
              </div>
            </>
          )}
        </>
      ) : (
        <StudioOff t={t} />
      )}
    </div>
  );
}
