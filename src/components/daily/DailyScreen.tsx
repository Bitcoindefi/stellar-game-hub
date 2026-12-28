import type { Metadata } from "next";
import { Link } from "@/components/i18n/Link";
import { featuredRun } from "@/lib/daily/featured";
import { dailyGames, dailyHref } from "@/lib/daily/game";
import { getDictionary, type Dictionary } from "@/lib/i18n";
import type { Locale } from "@/lib/i18n/config";
import { localeAlternates } from "@/lib/i18n/metadata";
import { DailyGame } from "./DailyGame";
import { DailyHome } from "./DailyHome";

/** Los textos que cambian de un juego a otro. */
const textsOf = (gameId: string, t: Dictionary["daily"]) => (gameId === "apagon" ? t.apagon : t);

export function dailyMetadata(lang: Locale, gameId: string): Metadata {
  const { metaTitle, metaDescription } = textsOf(gameId, getDictionary(lang).daily);
  return { title: metaTitle, description: metaDescription, alternates: localeAlternates(lang, dailyHref(gameId)) };
}

/** El Desafío diario de un juego: jugar, la tabla del día y qué garantiza el contrato. */
export async function DailyScreen({ lang, gameId }: { lang: Locale; gameId: string }) {
  const t = getDictionary(lang).daily;
  return (
    <div>
      <h1 className="title text-[2.75rem] md:text-[4rem]">{t.title}</h1>
      <p className="mt-2.5 max-w-[62ch] text-[1.0625rem] leading-snug text-muted">{textsOf(gameId, t).pitch}</p>
      {dailyGames.length > 1 && (
        <nav aria-label={t.chooseGame} className="mt-4 flex flex-wrap gap-2">
          {dailyGames.map((game) => (
            <Link key={game.id} href={dailyHref(game.id)} aria-current={game.id === gameId ? "page" : undefined} className="tag">
              {game.title}
            </Link>
          ))}
        </nav>
      )}
      <DailyGame id={gameId}>
        <DailyHome featured={await featuredRun(gameId)} />
      </DailyGame>
    </div>
  );
}
