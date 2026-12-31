import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GameShelf, GameTagLine } from "@/components/games/GameCard";
import { GameStage } from "@/components/games/GameStage";
import { GameProgressPanel } from "@/components/games/GameProgressPanel";
import { dailyHref, hasVerifiedRuns } from "@/lib/daily/game";
import { LicensePanel } from "@/components/games/LicensePanel";
import { Leaderboard } from "@/components/rankings/Leaderboard";
import { ScreenGallery } from "@/components/games/ScreenGallery";
import { RealMoneyNotice, Web3Disclosure } from "@/components/games/Web3Disclosure";
import { Link } from "@/components/i18n/Link";
import { IconPlay } from "@/components/shell/icons";
import { games, getGame, relatedGames } from "@/lib/games/catalog";
import { gistOf } from "@/lib/games/gist";
import { genreLabel, localize } from "@/lib/games/i18n";
import { isOtherChain, isStellarWeb3, needsAgeGate } from "@/lib/games/labels";
import { hostedSaves as hostedSavesOf, usesCamera } from "@/lib/games/frame-policy";
import { galleryImages, primaryImage } from "@/lib/games/screens";
import { isExternal, type GameManifest } from "@/lib/games/types";
import { getDictionary, type Dictionary } from "@/lib/i18n";
import { isLocale, type Locale } from "@/lib/i18n/config";
import { localeAlternates } from "@/lib/i18n/metadata";
import { SITE_IMAGE, SITE_URL } from "@/lib/site";

export function generateStaticParams() {
  return games.map((g) => ({ id: g.id }));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/games/[id]">): Promise<Metadata> {
  const { lang, id } = await params;
  const base = getGame(id);
  if (!base || !isLocale(lang)) return {};
  const t = getDictionary(lang);
  const game = localize(base, lang);
  const image = primaryImage(game);
  return {
    title: game.title,
    description: `${game.tagline} ${game.description}`.slice(0, 200),
    alternates: localeAlternates(lang, `/games/${game.id}`),
    openGraph: {
      type: "website",
      siteName: t.site.name,
      locale: t.ogLocale,
      url: `/${lang}/games/${game.id}`,
      title: t.game.metaTitle(game.title, t.site.name),
      description: game.tagline,
      // Sin captura propia, la imagen general del sitio.
      images: [image ? { url: image, alt: t.common.shotOf(game.title) } : SITE_IMAGE],
    },
    twitter: { card: "summary_large_image", title: game.title, description: game.tagline },
  };
}

export default async function GamePage({ params }: PageProps<"/[lang]/games/[id]">) {
  const { lang, id } = await params;
  const base = getGame(id);
  if (!base || !isLocale(lang)) notFound();

  const t = getDictionary(lang);
  const game = localize(base, lang);
  const images = galleryImages(game, lang);
  const related = relatedGames(base, 4);
  const blocked = game.embeddable === false;
  // Un build alojado guarda sólo si se carga desde el origen de juegos.
  const hostedSaves = hostedSavesOf(game);

  const chain = game.chain;
  const otherChain = isOtherChain(game);
  const chainFeatures = chain?.features ?? [];
  // Cada juego dice en qué sección está.
  const sectionLabel = !chain ? t.ux.tabs.all : otherChain ? t.nav.otherChains : t.nav.stellarWeb3;

  const gist = gistOf(game.id, lang);
  const caption = (
    <>
      <p className="text-sm font-semibold text-muted">
        {sectionLabel}
        {" · "}
        {genreLabel(game.genres[0], lang)}
      </p>
      <h1 className="title mt-1 text-[clamp(2.25rem,9.5vw,3rem)] lg:text-[3.5rem]">{game.title}</h1>
      <p className="mt-1.5 max-w-[52ch] text-[1.0625rem] leading-snug text-muted">{game.tagline}</p>
      <div className="mt-3.5 flex flex-wrap items-center gap-x-5 gap-y-2">
        <Link href={`/play/${game.id}`} className="btn btn-primary btn-lg min-w-44 max-sm:w-full">
          <IconPlay size={18} />
          {blocked ? t.play.openGame(game.title) : t.common.play}
        </Link>
        <GameTagLine game={game} compact wrap className="text-sm font-semibold" />
      </div>
    </>
  );

  return (
    <>
      <JsonLd game={game} lang={lang} />

      <GameStage game={game} sound sizes="(min-width: 1472px) 1408px, 100vw" className="md:max-h-[calc(100svh-7.5rem)] md:min-h-80">
        {caption}
      </GameStage>

      <div className="mt-10 grid gap-x-14 gap-y-12 md:mt-16 lg:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="min-w-0">
          <section aria-labelledby="que-haces">
            <h2 id="que-haces" className="heading text-[1.625rem] md:text-[2rem]">
              {gist ? t.ux.game.gistTitle : t.game.overview}
            </h2>
            {gist && (
              <ol className="mt-5 flex flex-col gap-3">
                {gist.map((line, i) => (
                  <li key={line} className="flex items-baseline gap-4">
                    <span aria-hidden="true" className="cifra grid h-9 w-9 shrink-0 translate-y-0.5 place-items-center rounded-full bg-on pt-px text-base text-on-ink">
                      {i + 1}
                    </span>
                    <span className="text-xl font-semibold leading-snug md:text-2xl md:leading-snug">{line}</span>
                  </li>
                ))}
              </ol>
            )}
            <p className={`max-w-[68ch] leading-relaxed text-muted ${gist ? "mt-7" : "mt-4 text-lg"}`}>{game.description}</p>
          </section>

          {images.length > 0 && (
            <section aria-labelledby="capturas" className="mt-12 md:mt-16">
              <h2 id="capturas" className="heading mb-4 text-[1.625rem]">
                {t.game.screenshots}
              </h2>
              <ScreenGallery title={game.title} images={images} />
            </section>
          )}

          {game.sdk && (
            <section className="mt-12 md:mt-16">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2 className="heading text-[1.625rem]">{t.ranking.title}</h2>
                <Link href={`/ranking?juego=${game.id}`} className="btn btn-get shrink-0">
                  {t.common.viewAll}
                </Link>
              </div>
              <Leaderboard query={`juego=${game.id}`} limit={5} emptyHint={t.ranking.emptyGame(game.title)} />
            </section>
          )}

          {game.achievements.length > 0 && (
            <section className="mt-12 md:mt-16">
              <h2 className="heading mb-4 text-[1.625rem]">{t.game.achievements}</h2>
              <GameProgressPanel game={game} mode="achievements" />
            </section>
          )}
        </div>

        <aside className="min-w-0">
          <GameProgressPanel game={game} mode="stats" />

          {/*
            Web3: el recuadro fijo "Antes de jugar", lo primero debajo del
            botón. Un juego de "Juegos" no habla de cadenas; si reporta
            puntajes, dice que los récords quedan en el perfil del hub.
          */}
          {chain && (
            <section aria-labelledby="antes-de-jugar" className="infobox mb-6">
              <h2 id="antes-de-jugar" className="heading flex items-center gap-2 px-5 pb-1.5 pt-4 text-lg">
                {t.game.beforeTitle}
                {needsAgeGate(game) && (
                  <span title={t.chip.adultLabel} className="score rounded-full bg-on px-1.5 font-sans text-[0.6875rem] leading-[1.35rem] text-on-ink">
                    {t.chip.adult}
                  </span>
                )}
              </h2>
              <RealMoneyNotice game={game} t={t} className="mx-5 mb-2 mt-1" />
              <Web3Disclosure game={game} t={t} />
              {chainFeatures.length > 0 && (
                <div className="px-5 py-4">
                  <h3 className="text-sm font-semibold">{isStellarWeb3(game) ? t.game.stellarTitle : t.game.web3Title}</h3>
                  <ul className="mt-1.5 list-disc pl-4 text-sm text-muted">
                    {chainFeatures.map((feature) => (
                      <li key={feature}>{feature}</li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}

          {usesCamera(game) && (
            <section aria-labelledby="camara" className="infobox mb-6">
              <div className="px-5 py-4">
                <h2 id="camara" className="heading text-lg">
                  {t.game.camera}
                </h2>
                <p className="mt-1.5 text-sm text-muted">{t.game.cameraText}</p>
              </div>
            </section>
          )}

          {hasVerifiedRuns(game) && (
            <div className="mb-6 rounded-(--radius-panel) bg-accent p-5 text-accent-ink">
              <p className="heading text-lg">{t.daily.name}</p>
              <p className="mt-1 text-[0.9375rem]">{t.daily.gameEntry(game.title)}</p>
              <Link href={dailyHref(game.id)} className="btn btn-secondary mt-4">
                {t.daily.rankingLink}
              </Link>
            </div>
          )}

          <h2 className="heading text-lg">{t.game.playTitle}</h2>
          <dl className="mt-1">
            <Fact label={t.game.controls}>{game.controls}</Fact>
            {game.touch && <Fact label={t.game.touch}>{{ yes: t.game.touchYes, partial: t.game.touchPartial, no: t.game.touchNo }[game.touch]}</Fact>}
            <Fact label={t.game.screen}>
              {{ any: t.game.orientationAny, landscape: t.game.orientationLandscape, portrait: t.game.orientationPortrait }[game.orientation]}
            </Fact>
            <Fact label={t.game.how}>
              {otherChain ? t.game.howExternalSite : blocked ? t.game.howBlocked : isExternal(game) ? t.game.howExternal : t.game.howLocal}
            </Fact>
            {hostedSaves !== null && <Fact label={t.game.saves}>{hostedSaves ? t.game.savesKept : t.game.savesLost}</Fact>}
            {!chain && game.sdk && <Fact label={t.game.scores}>{t.game.sdkNote}</Fact>}
            {!game.sdk && !otherChain && <Fact label={t.game.scores}>{isExternal(game) ? t.game.scoresExternal : t.game.scoresLocal}</Fact>}
          </dl>
        </aside>
      </div>

      <GameShelf title={t.game.related(game.title)} games={related} />

      {/* La letra chica, toda junta y al final: de quién es, con qué licencia y dónde está el código. */}
      <section aria-labelledby="letra-chica" className="mt-16 md:mt-24">
        <h2 id="letra-chica" className="heading mb-4 text-[1.625rem]">
          {t.ux.game.smallPrint}
        </h2>
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <Credits game={game} t={t} lang={lang} />
          <section aria-labelledby="licencia-y-codigo">
            <h3 id="licencia-y-codigo" className="sr-only">
              {t.licensePanel.title}
            </h3>
            <LicensePanel game={game} t={t} />
          </section>
        </div>
      </section>
    </>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="border-b border-line py-3 last:border-0">
      <dt className="text-sm font-semibold">{label}</dt>
      <dd className="mt-0.5 text-[0.9375rem] leading-snug text-muted">{children}</dd>
    </div>
  );
}

/** Los datos del juego: géneros, autor, de dónde sale, licencia y links. */
function Credits({ game, t, lang }: { game: GameManifest; t: Dictionary; lang: Locale }) {
  const genreHref = (genre: string) =>
    !game.chain ? `/explorar?genero=${encodeURIComponent(genre)}` : isStellarWeb3(game) ? `/web3?genero=${encodeURIComponent(genre)}` : null;
  return (
    <dl className="infobox px-5 py-1 text-sm">
      <Row label={t.game.author}>{game.author.url ? <Ext href={game.author.url}>{game.author.name}</Ext> : game.author.name}</Row>
      <Row label={t.game.genres}>
        <span className="flex flex-wrap justify-end gap-x-1">
          {game.genres.map((genre, i) => (
            <span key={genre}>
              {genreHref(genre) ? (
                <Link href={genreHref(genre)!} className="link">
                  {genreLabel(genre, lang)}
                </Link>
              ) : (
                genreLabel(genre, lang)
              )}
              {i < game.genres.length - 1 && ","}
            </span>
          ))}
        </span>
      </Row>
      {game.chain && <Row label={t.game.chain}>{game.chain.name}</Row>}
      {game.source && <Row label={t.game.source}>{game.source}</Row>}
      <Row label={t.game.license}>{game.licenseUrl ? <Ext href={game.licenseUrl}>{game.license}</Ext> : game.license}</Row>
      {(game.websiteUrl || game.repoUrl) && (
        <Row label={t.game.links}>
          <span className="flex flex-wrap justify-end gap-x-4 gap-y-1">
            {/*
              Un juego que pide 18+ no se enlaza directo: el link pasa por el
              launcher, que muestra el aviso y después abre su sitio.
            */}
            {game.websiteUrl &&
              (needsAgeGate(game) ? (
                <Link href={`/play/${game.id}`} className="link">
                  {t.game.website}
                </Link>
              ) : (
                <Ext href={game.websiteUrl}>{t.game.website}</Ext>
              ))}
            {game.repoUrl && <Ext href={game.repoUrl}>{t.game.code}</Ext>}
          </span>
        </Row>
      )}
    </dl>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-3">
      <dt className="shrink-0 text-muted">{label}</dt>
      <dd className="min-w-0 text-right font-medium">{children}</dd>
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

/** Datos estructurados para buscadores (schema.org/VideoGame). */
function JsonLd({ game, lang }: { game: GameManifest; lang: Locale }) {
  const image = primaryImage(game);
  const data = {
    "@context": "https://schema.org",
    "@type": "VideoGame",
    name: game.title,
    description: game.description,
    url: `${SITE_URL}/${lang}/games/${game.id}`,
    genre: game.genres.map((genre) => genreLabel(genre, lang)),
    gamePlatform: "Web browser",
    applicationCategory: "Game",
    operatingSystem: "Any",
    inLanguage: lang,
    author: { "@type": "Organization", name: game.author.name, ...(game.author.url ? { url: game.author.url } : {}) },
    ...(image ? { image: image.startsWith("http") ? image : `${SITE_URL}${image}` } : {}),
    ...(game.releasedAt ? { datePublished: game.releasedAt } : {}),
    offers: { "@type": "Offer", price: 0, priceCurrency: "USD", availability: "https://schema.org/InStock" },
    isAccessibleForFree: game.chain?.spend !== "required",
    ...(needsAgeGate(game) ? { typicalAgeRange: "18-" } : {}),
  };
  return (
    <script
      type="application/ld+json"
      // `<` escapado para que ningún texto del manifiesto pueda cerrar el tag.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
