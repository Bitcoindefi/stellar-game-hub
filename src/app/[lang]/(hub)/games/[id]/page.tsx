import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GameCard, GameGrid } from "@/components/games/GameCard";
import { GameProgressPanel } from "@/components/games/GameProgressPanel";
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

  return (
    <div className="mx-auto max-w-[80rem]">
      <JsonLd game={game} lang={lang} />

      <nav aria-label={t.game.breadcrumb} className="mb-3 flex items-center gap-2 text-[0.8125rem] text-muted">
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

      <h1 className="title text-3xl sm:text-4xl">{game.title}</h1>
      <p className="mt-2 max-w-2xl text-[0.9375rem] text-muted">{game.tagline}</p>

      <div className="mt-6 grid gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0">
          {images.length > 0 ? (
            <ScreenGallery title={game.title} images={images} />
          ) : (
            <div className="aspect-video overflow-hidden rounded-(--radius-screen)">
              <CoverArt game={game} priority />
            </div>
          )}
        </div>

        {/* En celular la descripción va antes que la ficha; en escritorio la ficha es la columna derecha. */}
        <aside className="max-lg:order-3 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <div className="lg:sticky lg:top-20">
            {/* En celular esto lo cubre la barra fija de abajo. */}
            <div className="hidden md:block">
              <p className="title text-xl">{t.common.free}</p>
              <Link href={`/play/${game.id}`} className="btn btn-primary btn-lg btn-block mt-3">
                {blocked ? t.play.openGame(game.title) : t.common.playNow}
              </Link>
              <p className="mt-2 text-center text-xs text-muted">{t.game.installNote}</p>
            </div>

            <GameProgressPanel game={game} mode="stats" />

            <Credits game={game} t={t} lang={lang} />
          </div>
        </aside>

        <div className="min-w-0 max-lg:order-2">
          <p className="max-w-[70ch] text-[0.9375rem] leading-relaxed">{game.description}</p>

          {game.stellar && game.stellar.features.length > 0 && (
            <section className="mt-8">
              <h2 className="heading text-lg">{t.game.stellarTitle}</h2>
              <ul className="mt-3 flex flex-wrap gap-2">
                {game.stellar.features.map((feature) => (
                  <li key={feature} className="tag">
                    {feature}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="mt-8">
            <h2 className="heading text-lg">{t.game.beforeTitle}</h2>
            <dl className="mt-3 divide-y divide-line border-y border-line">
              <Fact label={t.game.how}>{blocked ? t.game.howBlocked : isExternal(game) ? t.game.howExternal : t.game.howLocal}</Fact>
              {game.stellar && (
                <Fact label={t.game.wallet}>
                  {{ required: t.game.walletRequired, optional: t.game.walletOptional, none: t.game.walletNone }[game.stellar.wallet]}
                </Fact>
              )}
              {game.stellar && (
                <Fact label={t.game.network}>
                  {
                    { testnet: t.game.networkTestnet, mainnet: t.game.networkMainnet, "sin confirmar": t.game.networkUnknown }[
                      game.stellar.network
                    ]
                  }
                </Fact>
              )}
              <Fact label={t.game.controls}>{game.controls}</Fact>
              <Fact label={t.game.screen}>
                {
                  { any: t.game.orientationAny, landscape: t.game.orientationLandscape, portrait: t.game.orientationPortrait }[
                    game.orientation
                  ]
                }
              </Fact>
              {!game.sdk && <Fact label={t.game.scores}>{isExternal(game) ? t.game.scoresExternal : t.game.scoresLocal}</Fact>}
            </dl>
          </section>

          {game.achievements.length > 0 && (
            <section className="mt-8">
              <h2 className="heading mb-3 text-lg">{t.game.achievements}</h2>
              <GameProgressPanel game={game} mode="achievements" />
            </section>
          )}
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-12">
          <h2 className="heading mb-4 text-lg">{t.game.related(game.title)}</h2>
          <GameGrid>
            {related.map((g) => (
              <li key={g.id}>
                <GameCard game={g} />
              </li>
            ))}
          </GameGrid>
        </section>
      )}

      {/* En celular el botón de jugar queda siempre a mano, arriba de las pestañas. */}
      <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom,0px))] z-20 flex items-center gap-3 border-t border-line bg-surface/95 px-4 py-2.5 backdrop-blur md:hidden">
        <div className="min-w-0 flex-1">
          <p className="heading truncate text-sm">{game.title}</p>
          <p className="truncate text-xs text-muted">{t.game.freeNote}</p>
        </div>
        <Link href={`/play/${game.id}`} className="btn btn-primary min-w-24 shrink-0">
          {blocked ? t.common.open : t.common.play}
        </Link>
      </div>
      {/* Lugar para que la barra fija no tape el final de la página. */}
      <div className="h-16 md:hidden" aria-hidden="true" />
    </div>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-x-6 gap-y-0.5 py-3 sm:grid-cols-[9rem_1fr]">
      <dt className="text-[0.8125rem] text-muted">{label}</dt>
      <dd className="max-w-[62ch]">{children}</dd>
    </div>
  );
}

/** La tabla de datos del costado: géneros, autor, origen, licencia y links. */
function Credits({ game, t, lang }: { game: GameManifest; t: Dictionary; lang: Locale }) {
  return (
    <dl className="divide-y divide-line border-y border-line text-[0.8125rem] md:mt-5">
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
    <div className="flex items-baseline justify-between gap-4 py-3">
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
