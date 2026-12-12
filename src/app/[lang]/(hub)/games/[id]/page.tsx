import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GameIcon, GameShelf } from "@/components/games/GameCard";
import { GameProgressPanel } from "@/components/games/GameProgressPanel";
import { Leaderboard } from "@/components/rankings/Leaderboard";
import { CoverArt } from "@/components/games/CoverArt";
import { ScreenGallery } from "@/components/games/ScreenGallery";
import { Link } from "@/components/i18n/Link";
import { games, getGame, relatedGames } from "@/lib/games/catalog";
import { genreLabel, localize } from "@/lib/games/i18n";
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
  const images = galleryImages(game);
  const related = relatedGames(base, 5);
  const blocked = game.embeddable === false;

  // Lo que hay que saber antes de tocar "jugar". Un juego de Stellar dice qué
  // pide de wallet y en qué red corre; uno de otra cadena, que no es de
  // Stellar, que usa activos reales y qué cuesta entrar.
  const notices: { label: string; text: string }[] = game.web3
    ? [
        { label: t.game.ecosystem, text: t.game.chainNote(game.web3.chain) },
        { label: t.game.network, text: t.game.networkMainnet },
        { label: t.game.wallet, text: { free: t.game.accessFree, paid: t.game.accessPaid, nft: t.game.accessNft }[game.web3.access] },
      ]
    : game.stellar
      ? [
          {
            label: t.game.wallet,
            text: { required: t.game.walletRequired, optional: t.game.walletOptional, none: t.game.walletNone }[game.stellar.wallet],
          },
          {
            label: t.game.network,
            text: { testnet: t.game.networkTestnet, mainnet: t.game.networkMainnet, "sin confirmar": t.game.networkUnknown }[game.stellar.network],
          },
        ]
      : [];
  const chainFeatures = game.web3?.features ?? game.stellar?.features ?? [];

  return (
    <div className="mx-auto max-w-[80rem]">
      <JsonLd game={game} lang={lang} />

      <nav aria-label={t.game.breadcrumb} className="mb-4 hidden items-center gap-2 text-sm text-muted md:flex">
        <Link href="/" className="hover:text-text">
          {t.nav.store}
        </Link>
        <span aria-hidden="true" className="text-faint">
          /
        </span>
        <Link href={`/explorar?genero=${encodeURIComponent(game.genres[0])}`} className="hover:text-text">
          {genreLabel(game.genres[0], lang)}
        </Link>
      </nav>

      <div className="grid gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
        {/* Celular: la captura principal a todo el ancho. Pantallas anchas: la galería. */}
        <div className="min-w-0">
          <div className="-mx-4 -mt-2 aspect-video bg-surface-2 md:mx-0 md:mt-0 md:overflow-hidden md:rounded-(--radius-screen) lg:hidden">
            <CoverArt game={game} priority />
          </div>
          <div className="hidden lg:block">
            {images.length > 0 ? (
              <ScreenGallery title={game.title} images={images} />
            ) : (
              <div className="aspect-video overflow-hidden rounded-(--radius-screen)">
                <CoverArt game={game} priority />
              </div>
            )}
          </div>
        </div>

        <aside className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <div className="lg:sticky lg:top-20">
            <div className="flex items-center gap-4">
              <GameIcon game={game} size="lg" />
              <div className="min-w-0">
                <h1 className="text-2xl font-semibold leading-tight">{game.title}</h1>
                <p className="mt-1 truncate text-sm text-muted">{t.game.by(game.author.name)}</p>
              </div>
            </div>

            <p className="mt-5 text-sm font-semibold">
              {game.web3 ? { free: t.game.priceFree, paid: t.game.pricePaid, nft: t.game.priceNft }[game.web3.access] : t.common.free}
            </p>
            <Link href={`/play/${game.id}`} className="btn btn-primary btn-lg btn-block mt-2">
              {blocked ? t.play.openGame(game.title) : t.common.playNow}
            </Link>

            {notices.length > 0 && (
              <dl className="infobox mt-5 text-sm">
                {notices.map((notice) => (
                  <div key={notice.label} className="px-4 py-3">
                    <dt className="sr-only">{notice.label}</dt>
                    <dd className="text-muted">{notice.text}</dd>
                  </div>
                ))}
              </dl>
            )}

            <GameProgressPanel game={game} mode="stats" />

            <div className="mt-6 hidden lg:block">
              <Credits game={game} t={t} lang={lang} />
            </div>
          </div>
        </aside>

        <div className="min-w-0">
          <section>
            <h2 className="heading text-xl">{t.game.overview}</h2>
            <p className="mt-4 text-base">{game.tagline}</p>
            <p className="mt-4 max-w-[70ch] leading-relaxed text-muted">{game.description}</p>
          </section>

          {images.length > 1 && (
            <section className="mt-9 lg:hidden">
              <h2 className="heading mb-4 text-xl">{t.game.screenshots}</h2>
              <ScreenGallery title={game.title} images={images} />
            </section>
          )}

          {chainFeatures.length > 0 && (
            <section className="mt-9">
              <h2 className="heading text-xl">{game.web3 ? t.game.web3Title : t.game.stellarTitle}</h2>
              <ul className="mt-4 flex flex-wrap gap-2">
                {chainFeatures.map((feature) => (
                  <li key={feature} className="tag">
                    {feature}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="mt-9">
            <h2 className="heading text-xl">{t.game.beforeTitle}</h2>
            <dl className="mt-4 divide-y divide-line border-y border-line">
              <Fact label={t.game.how}>
                {game.web3 ? t.game.howExternalSite : blocked ? t.game.howBlocked : isExternal(game) ? t.game.howExternal : t.game.howLocal}
              </Fact>
              <Fact label={t.game.controls}>{game.controls}</Fact>
              <Fact label={t.game.screen}>
                {
                  { any: t.game.orientationAny, landscape: t.game.orientationLandscape, portrait: t.game.orientationPortrait }[
                    game.orientation
                  ]
                }
              </Fact>
              {!game.sdk && !game.web3 && <Fact label={t.game.scores}>{isExternal(game) ? t.game.scoresExternal : t.game.scoresLocal}</Fact>}
            </dl>
          </section>

          {game.sdk && (
            <section className="mt-9">
              <div className="mb-2 flex items-center justify-between gap-3">
                <h2 className="heading text-xl">{t.ranking.title}</h2>
                <Link href={`/ranking?juego=${game.id}`} className="btn btn-get shrink-0">
                  {t.common.viewAll}
                </Link>
              </div>
              <Leaderboard query={`juego=${game.id}`} limit={5} emptyHint={t.ranking.emptyGame(game.title)} />
            </section>
          )}

          {game.achievements.length > 0 && (
            <section className="mt-9">
              <h2 className="heading mb-4 text-xl">{t.game.achievements}</h2>
              <GameProgressPanel game={game} mode="achievements" />
            </section>
          )}

          <section className="mt-9 lg:hidden">
            <h2 className="heading mb-4 text-xl">{t.game.credits}</h2>
            <Credits game={game} t={t} lang={lang} />
          </section>
        </div>
      </div>

      <GameShelf title={t.game.related(game.title)} games={related} />
    </div>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-x-6 gap-y-0.5 py-3.5 sm:grid-cols-[10rem_1fr]">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="max-w-[62ch]">{children}</dd>
    </div>
  );
}

/** La tabla de datos del costado: géneros, autor, origen, licencia y links. */
function Credits({ game, t, lang }: { game: GameManifest; t: Dictionary; lang: Locale }) {
  return (
    <dl className="divide-y divide-line border-y border-line text-sm">
      <Row label={t.game.genres}>
        <span className="flex flex-wrap justify-end gap-x-1">
          {game.genres.map((genre, i) => (
            <span key={genre}>
              <Link href={`/explorar?genero=${encodeURIComponent(genre)}`} className="link">
                {genreLabel(genre, lang)}
              </Link>
              {i < game.genres.length - 1 && ","}
            </span>
          ))}
        </span>
      </Row>
      {game.web3 && <Row label={t.game.ecosystem}>{game.web3.chain}</Row>}
      <Row label={t.game.author}>{game.author.url ? <Ext href={game.author.url}>{game.author.name}</Ext> : game.author.name}</Row>
      {game.source && <Row label={t.game.source}>{game.source}</Row>}
      <Row label={t.game.license}>{game.licenseUrl ? <Ext href={game.licenseUrl}>{game.license}</Ext> : game.license}</Row>
      {(game.websiteUrl || game.repoUrl) && (
        <Row label={t.game.links}>
          <span className="flex flex-wrap justify-end gap-x-4 gap-y-1">
            {game.websiteUrl && <Ext href={game.websiteUrl}>{t.game.website}</Ext>}
            {game.repoUrl && <Ext href={game.repoUrl}>{t.game.code}</Ext>}
          </span>
        </Row>
      )}
    </dl>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-3.5">
      <dt className="shrink-0 text-muted">{label}</dt>
      <dd className="min-w-0 text-right">{children}</dd>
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
  };
  return (
    <script
      type="application/ld+json"
      // `<` escapado para que ningún texto del manifiesto pueda cerrar el tag.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
