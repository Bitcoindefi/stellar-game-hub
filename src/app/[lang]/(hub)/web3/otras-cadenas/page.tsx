import type { Metadata } from "next";
import { GameCard, GameGrid, GameRows } from "@/components/games/GameCard";
import { DirectoryBrowser } from "@/components/web3/DirectoryBrowser";
import { otherChainGames } from "@/lib/games/catalog";
import { getDictionary } from "@/lib/i18n";
import { isLocale } from "@/lib/i18n/config";
import { localeAlternates } from "@/lib/i18n/metadata";
import { directory, directoryChains } from "@/lib/web3-directory";
import { SOURCES } from "@/lib/web3-directory/parse";

export async function generateMetadata({ params }: PageProps<"/[lang]/web3/otras-cadenas">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = getDictionary(lang).others;
  return {
    title: t.metaTitle,
    description: t.metaDescription(directory.games.length + otherChainGames.length, directoryChains.length),
    alternates: localeAlternates(lang, "/web3/otras-cadenas"),
  };
}

/**
 * Web3 en otras cadenas: todo lo que no es de Stellar vive acá, separado del
 * resto: unos pocos juegos elegidos a mano, con ficha y capturas, y un
 * directorio largo que se arma solo a partir de fuentes públicas. Antes era
 * /otros-ecosistemas; esa ruta redirige acá (next.config.ts).
 */
export default async function OtherChainsPage({ params }: PageProps<"/[lang]/web3/otras-cadenas">) {
  const { lang } = await params;
  if (!isLocale(lang)) return null;
  const t = getDictionary(lang).others;
  const sources = SOURCES.map((s) => ({ ...s, row: directory.sources.find((r) => r.id === s.id) })).filter((s) => s.row && s.row.listed > 0);
  const updated = directory.generatedAt ? new Date(directory.generatedAt).toLocaleDateString(getDictionary(lang).locale, { dateStyle: "long" }) : null;

  return (
    <div className="mx-auto max-w-[90rem]">
      <h1 className="title text-[2rem]">{t.title}</h1>
      <p className="mt-2 max-w-[68ch] text-muted">{t.intro}</p>
      <p className="infobox mt-4 max-w-[68ch] px-4 py-3 text-sm text-muted">{t.warning}</p>

      <section className="mt-9">
        <h2 className="heading text-xl">{t.picksTitle}</h2>
        <p className="mt-1 text-sm text-muted">{t.picksSubtitle}</p>
        <div className="mt-3 lg:hidden">
          <GameRows games={otherChainGames} compact />
        </div>
        <div className="mt-4 hidden lg:block">
          <GameGrid>
            {otherChainGames.map((g) => (
              <li key={g.id}>
                <GameCard game={g} compact />
              </li>
            ))}
          </GameGrid>
        </div>
      </section>

      <section className="mt-12" aria-labelledby="directorio">
        <h2 id="directorio" className="heading text-xl">
          {t.directoryTitle}
        </h2>
        <p className="mt-1 max-w-[68ch] text-sm text-muted">{t.directorySubtitle}</p>
        {directory.games.length === 0 ? (
          <p className="mt-4 text-sm text-muted">{t.directoryEmpty}</p>
        ) : (
          <div className="mt-4">
            <DirectoryBrowser />
          </div>
        )}
      </section>

      {sources.length > 0 && (
        <section className="mt-12 max-w-[68ch]">
          <h2 className="heading text-base">{t.sourcesTitle}</h2>
          <ul className="mt-2 flex flex-col gap-2 text-sm text-muted">
            {sources.map((s) => (
              <li key={s.id}>
                <a href={s.url} target="_blank" rel="noopener noreferrer" className="link">
                  {s.name}
                </a>
                {": "}
                {s.about[lang]} {t.sourceCount(s.row!.listed)}
              </li>
            ))}
          </ul>
          {updated && <p className="mt-3 text-[0.8125rem] text-faint">{t.updated(updated)}</p>}
        </section>
      )}
    </div>
  );
}
