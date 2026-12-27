import type { Metadata } from "next";
import { CommitLink } from "@/components/games/LicensePanel";
import { HideIfRemoved } from "@/components/games/HideIfRemoved";
import { Link } from "@/components/i18n/Link";
import { games } from "@/lib/games/catalog";
import { hostedGames } from "@/lib/games/credits";
import { localize } from "@/lib/games/i18n";
import { isOtherChain, isStellarWeb3, section } from "@/lib/games/labels";
import type { GameManifest } from "@/lib/games/types";
import { getDictionary, type Dictionary } from "@/lib/i18n";
import { isLocale } from "@/lib/i18n/config";
import { localeAlternates } from "@/lib/i18n/metadata";

const REPO = "https://github.com/Bitcoindefi/stellar-game-hub";

export async function generateMetadata({ params }: PageProps<"/[lang]/creditos">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = getDictionary(lang).credits;
  return { title: t.metaTitle, description: t.metaDescription, alternates: localeAlternates(lang, "/creditos") };
}

/**
 * Créditos y licencias. Primero los builds que sirve el hub, con todo lo que
 * pide su licencia (ver credits.ts); después los juegos que corren desde su
 * propio sitio, con la licencia que declara cada uno; al final, el hub.
 */
export default async function CreditsPage({ params }: PageProps<"/[lang]/creditos">) {
  const { lang } = await params;
  if (!isLocale(lang)) return null;
  const dict = getDictionary(lang);
  const t = dict.credits;
  const p = dict.licensePanel;
  const hosted = hostedGames(games).map((g) => localize(g, lang));
  const hostedIds = new Set(hosted.map((g) => g.id));
  const others = games.filter((g) => !hostedIds.has(g.id)).map((g) => localize(g, lang));
  // Igual que en el resto del hub, Juegos y Web3 no se mezclan.
  const groups = [
    { id: "otros-juegos", title: dict.nav.groupGames, list: others.filter((g) => section(g) === "juegos") },
    { id: "otros-stellar", title: dict.nav.stellarWeb3, list: others.filter(isStellarWeb3) },
    { id: "otros-cadenas", title: dict.nav.otherChains, list: others.filter(isOtherChain) },
  ].filter((group) => group.list.length > 0);

  return (
    <div className="mx-auto max-w-[70rem]">
      <h1 className="title text-[2.75rem] md:text-[4rem]">{t.title}</h1>
      <p className="mt-2 max-w-[68ch] text-muted">{t.intro}</p>

      <section aria-labelledby="alojados" className="mt-9">
        <h2 id="alojados" className="heading text-[1.625rem]">
          {t.hostedTitle}
        </h2>
        <p className="mt-1.5 max-w-[68ch] text-sm text-muted">{t.hostedIntro}</p>
        {hosted.length === 0 ? (
          <p className="infobox mt-4 px-4 py-3 text-sm text-muted">{t.hostedEmpty}</p>
        ) : (
          <ul className="mt-4 grid gap-4 md:grid-cols-2">
            {hosted.map((g) => {
              const info = g.openSource!;
              return (
                <HideIfRemoved key={g.id} id={g.id}>
                  <li className="infobox text-sm">
                    <div className="flex items-baseline justify-between gap-3 px-4 pt-3">
                      <Link href={`/games/${g.id}`} className="heading text-base hover:underline">
                        {g.title}
                      </Link>
                      {g.origin === "port" && <span className="shrink-0 text-xs text-muted">{t.portBadge}</span>}
                    </div>
                    <dl className="divide-y divide-line px-4">
                      <Row label={p.holder}>{info.holder}</Row>
                      <Row label={p.codeLicense}>
                        {info.codeLicense} (<Ext href={info.licenseTextUrl}>{p.fullText}</Ext>)
                        {info.codeLicenseNote && <span className="mt-0.5 block text-muted">{info.codeLicenseNote}</span>}
                      </Row>
                      <Row label={p.assets}>
                        {info.assetsLicenseUrl ? <Ext href={info.assetsLicenseUrl}>{info.assetsLicense}</Ext> : info.assetsLicense}
                      </Row>
                      <Row label={p.upstream}>
                        <Ext href={info.upstreamUrl}>{info.upstreamUrl.replace(/^https:\/\//, "")}</Ext>
                      </Row>
                      {info.commit && (
                        <Row label={p.version}>
                          <CommitLink upstreamUrl={info.upstreamUrl} commit={info.commit} label={p.commit} />
                        </Row>
                      )}
                      {info.sourceUrl && (
                        <Row label={p.source}>
                          <Ext href={info.sourceUrl}>{p.sourceLink}</Ext>
                        </Row>
                      )}
                      {info.buildScriptsUrl && (
                        <Row label={p.buildScripts}>
                          <Ext href={info.buildScriptsUrl}>{p.buildScriptsLink}</Ext>
                          {info.buildScriptsRepoUrl && (
                            <span className="mt-0.5 block">
                              <Ext href={info.buildScriptsRepoUrl}>{p.buildScriptsRepoLink}</Ext>
                            </span>
                          )}
                        </Row>
                      )}
                    </dl>
                  </li>
                </HideIfRemoved>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="otros-sitios" className="mt-10">
        <h2 id="otros-sitios" className="heading text-[1.625rem]">
          {t.externalTitle}
        </h2>
        <p className="mt-1.5 max-w-[68ch] text-sm text-muted">{t.externalIntro}</p>
        {groups.map((group) => (
          <section key={group.id} aria-labelledby={group.id} className="mt-6">
            <h3 id={group.id} className="heading text-base">
              {group.title}
            </h3>
            <ExternalList games={group.list} dict={dict} />
            <ExternalTable games={group.list} dict={dict} />
          </section>
        ))}
      </section>

      <section aria-labelledby="el-hub" className="mt-10 grid gap-6 md:grid-cols-2">
        <div>
          <h2 id="el-hub" className="heading text-[1.625rem]">
            {t.hubTitle}
          </h2>
          <p className="mt-1.5 max-w-[60ch] text-sm text-muted">
            {t.hubBody}{" "}
            <Ext href={`${REPO}/blob/main/LICENSE`}>{t.hubLink}</Ext>
          </p>
        </div>
        <div>
          <h2 className="heading text-[1.625rem]">{t.reportTitle}</h2>
          <p className="mt-1.5 max-w-[60ch] text-sm text-muted">
            {t.reportBody}{" "}
            <Link href="/legal/takedown" className="link">
              {t.reportLink}
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
}

/** Celular: una fila por juego, con el autor, la licencia y el código abajo del nombre. */
function ExternalList({ games: list, dict }: { games: GameManifest[]; dict: Dictionary }) {
  const t = dict.credits;
  return (
    <ul className="mt-2 divide-y divide-line border-y border-line text-sm sm:hidden">
      {list.map((g) => (
        <HideIfRemoved key={g.id} id={g.id}>
          <li className="py-2.5">
            <Link href={`/games/${g.id}`} className="link font-medium">
              {g.title}
            </Link>
            <p className="mt-0.5 break-words text-muted">
              <span className="sr-only">{t.colAuthor}: </span>
              {g.author.url ? <Ext href={g.author.url}>{g.author.name}</Ext> : g.author.name}
              {" · "}
              <span className="sr-only">{t.colLicense}: </span>
              {g.licenseUrl ? <Ext href={g.licenseUrl}>{g.license}</Ext> : g.license}
              {" · "}
              <span className="sr-only">{t.colCode}: </span>
              {g.repoUrl ? <Ext href={g.repoUrl}>{t.repo}</Ext> : <span className="text-faint">{dict.licensePanel.noCode}</span>}
            </p>
          </li>
        </HideIfRemoved>
      ))}
    </ul>
  );
}

/** Pantallas más anchas: la tabla, con las celdas que pueden partirse en dos renglones. */
function ExternalTable({ games: list, dict }: { games: GameManifest[]; dict: Dictionary }) {
  const t = dict.credits;
  return (
    <table className="mt-2 hidden w-full table-fixed text-left text-sm sm:table">
      <thead className="text-muted">
        <tr className="border-b border-line">
          <th scope="col" className="w-[30%] py-2 pr-4 font-normal">
            {t.colGame}
          </th>
          <th scope="col" className="w-[25%] py-2 pr-4 font-normal">
            {t.colAuthor}
          </th>
          <th scope="col" className="w-[25%] py-2 pr-4 font-normal">
            {t.colLicense}
          </th>
          <th scope="col" className="py-2 font-normal">
            {t.colCode}
          </th>
        </tr>
      </thead>
      <tbody className="divide-y divide-line">
        {list.map((g) => (
          <HideIfRemoved key={g.id} id={g.id}>
            <tr className="align-top">
              <td className="break-words py-2.5 pr-4">
                <Link href={`/games/${g.id}`} className="link">
                  {g.title}
                </Link>
              </td>
              <td className="break-words py-2.5 pr-4">{g.author.url ? <Ext href={g.author.url}>{g.author.name}</Ext> : g.author.name}</td>
              <td className="break-words py-2.5 pr-4">{g.licenseUrl ? <Ext href={g.licenseUrl}>{g.license}</Ext> : g.license}</td>
              <td className="break-words py-2.5">
                {g.repoUrl ? <Ext href={g.repoUrl}>{t.repo}</Ext> : <span className="text-faint">{dict.licensePanel.noCode}</span>}
              </td>
            </tr>
          </HideIfRemoved>
        ))}
      </tbody>
    </table>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-x-4 gap-y-0.5 py-2.5 sm:grid-cols-[10rem_1fr]">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

function Ext({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="link">
      {children}
    </a>
  );
}
