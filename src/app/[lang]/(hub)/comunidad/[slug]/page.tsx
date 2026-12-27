import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CoverArt } from "@/components/games/CoverArt";
import { GameIcon } from "@/components/games/GameCard";
import { ScreenGallery } from "@/components/games/ScreenGallery";
import { Link } from "@/components/i18n/Link";
import { ReportButton } from "@/components/studio/ReportButton";
import { genreLabel, localize } from "@/lib/games/i18n";
import type { CommunityInfo } from "@/lib/games/types";
import { getDictionary, type Dictionary } from "@/lib/i18n";
import { isLocale } from "@/lib/i18n/config";
import { localeAlternates } from "@/lib/i18n/metadata";
import { explorerTxUrl } from "@/lib/stellar/arcade";
import { explorerAccountUrl, shortAddress } from "@/lib/stellar/config";
import { explorerContractUrl, FAKE_STUDIO, STUDIO_ADDRESS } from "@/lib/stellar/studio";
import { ORIGINS } from "@/lib/games/frame-policy";
import { communityGame, communityGames } from "@/lib/studio/community";
import { buildBase } from "@/lib/studio/ids";

/**
 * La ficha de un juego de la comunidad. Se llega con la dirección de siempre,
 * `/games/c-<nombre>`: el proxy la trae acá (ver src/lib/routing.ts). Todo lo
 * que escribió el autor se muestra como texto.
 */
export async function generateStaticParams() {
  const games = await communityGames();
  // Cache Components pide al menos uno. Ese nombre no lo puede tener ningún juego.
  return games.length > 0 ? games.map((g) => ({ slug: g.community!.slug })) : [{ slug: "_" }];
}

/** Uno recién aprobado no estaba en el último build: la primera visita espera a que se arme su página. */
export const instant = false;

export async function generateMetadata({ params }: PageProps<"/[lang]/comunidad/[slug]">): Promise<Metadata> {
  const { lang, slug } = await params;
  const base = isLocale(lang) ? await communityGame(slug) : null;
  if (!base || !isLocale(lang)) return {};
  const t = getDictionary(lang);
  const game = localize(base, lang);
  return {
    title: game.title,
    description: game.tagline,
    alternates: localeAlternates(lang, `/games/${game.id}`),
    openGraph: {
      type: "website",
      siteName: t.site.name,
      locale: t.ogLocale,
      url: `/${lang}/games/${game.id}`,
      title: t.game.metaTitle(game.title, t.site.name),
      description: game.tagline,
      images: [{ url: game.cover.image!, alt: t.common.shotOf(game.title) }],
    },
  };
}

export default async function CommunityGamePage({ params }: PageProps<"/[lang]/comunidad/[slug]">) {
  const { lang, slug } = await params;
  const base = isLocale(lang) ? await communityGame(slug) : null;
  if (!base || !isLocale(lang)) notFound();
  const t = getDictionary(lang);
  const game = localize(base, lang);
  const info = game.community!;

  return (
    <div className="mx-auto max-w-[80rem]">
      <nav aria-label={t.game.breadcrumb} className="mb-4 hidden items-center gap-2 text-sm text-muted md:flex">
        <Link href="/comunidad" className="hover:text-text">
          {t.studio.name}
        </Link>
        <span aria-hidden="true" className="text-faint">
          /
        </span>
        <span>{genreLabel(game.genres[0], lang)}</span>
      </nav>

      <div className="grid gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0">
          <div className="-mx-4 -mt-2 aspect-video bg-surface-2 md:mx-0 md:mt-0 md:overflow-hidden md:rounded-(--radius-screen) lg:hidden">
            <CoverArt game={game} priority />
          </div>
          <div className="hidden lg:block">
            <ScreenGallery title={game.title} images={info.images} />
          </div>
        </div>

        <aside className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <div className="lg:sticky lg:top-20">
            <div className="flex items-center gap-4">
              <GameIcon game={game} size="lg" />
              <div className="min-w-0">
                <h1 className="text-2xl font-semibold leading-tight [overflow-wrap:anywhere]">{game.title}</h1>
                <p className="mt-1 truncate text-sm text-muted">{t.game.by(game.author.name)}</p>
              </div>
            </div>
            <p className="mt-5 text-sm font-semibold">{t.common.free}</p>
            <Link href={`/play/${game.id}`} className="btn btn-primary btn-lg btn-block mt-2">
              {t.common.playNow}
            </Link>
            <dl className="mt-5 divide-y divide-line border-y border-line text-sm">
              <Row label={t.studio.game.from}>{FAKE_STUDIO ? t.daily.simulatedTag : t.studio.game.signed}</Row>
              <Row label={t.game.author}>{game.author.url ? <Ext href={game.author.url}>{game.author.name}</Ext> : game.author.name}</Row>
              <Row label={t.studio.game.authorAccount}>
                {FAKE_STUDIO ? <span className="score">{shortAddress(info.author, 5)}</span> : <Ext href={explorerAccountUrl(info.author)}>{shortAddress(info.author, 5)}</Ext>}
              </Row>
              <Row label={t.game.genres}>{game.genres.map((g) => genreLabel(g, lang)).join(", ")}</Row>
              <Row label={t.game.license}>{game.licenseUrl ? <Ext href={game.licenseUrl}>{game.license}</Ext> : (t.studio.publish.licenseOptions[base.license] ?? game.license)}</Row>
              {game.repoUrl && (
                <Row label={t.game.links}>
                  <Ext href={game.repoUrl}>{t.game.code}</Ext>
                </Row>
              )}
            </dl>
            <div className="mt-3">
              <ReportButton slug={info.slug} id={game.id} />
            </div>
          </div>
        </aside>

        <div className="min-w-0">
          <section>
            <h2 className="heading text-xl">{t.game.overview}</h2>
            <p className="mt-4 text-base">{game.tagline}</p>
            <p className="mt-4 max-w-[70ch] whitespace-pre-line leading-relaxed text-muted [overflow-wrap:anywhere]">{game.description}</p>
          </section>

          {info.video && (
            <section className="mt-9">
              <h2 className="heading mb-4 text-xl">{t.studio.game.video}</h2>
              <video controls muted playsInline preload="none" poster={game.cover.image} className="aspect-video w-full rounded-(--radius-screen) bg-surface-2">
                <source src={info.video.url} type={info.video.type} />
              </video>
            </section>
          )}

          {info.images.length > 1 && (
            <section className="mt-9 lg:hidden">
              <h2 className="heading mb-4 text-xl">{t.game.screenshots}</h2>
              <ScreenGallery title={game.title} images={info.images} />
            </section>
          )}

          <section className="mt-9">
            <h2 className="heading text-xl">{t.game.playTitle}</h2>
            <dl className="mt-4 divide-y divide-line border-y border-line">
              <Fact label={t.game.how}>{t.studio.game.isolated}</Fact>
              <Fact label={t.game.controls}>{game.controls}</Fact>
              <Fact label={t.studio.game.players}>{t.studio.publish.playersOptions[info.players]}</Fact>
              <Fact label={t.game.screen}>{{ any: t.game.orientationAny, landscape: t.game.orientationLandscape, portrait: t.game.orientationPortrait }[game.orientation]}</Fact>
              {game.touch && <Fact label={t.game.touch}>{{ yes: t.game.touchYes, partial: t.game.touchPartial, no: t.game.touchNo }[game.touch]}</Fact>}
              <Fact label={t.game.saves}>{t.studio.game.saves}</Fact>
            </dl>
          </section>

          {info.credits && (
            <section className="mt-9">
              <h2 className="heading text-xl">{t.studio.game.credits}</h2>
              <p className="mt-4 max-w-[70ch] whitespace-pre-line text-muted [overflow-wrap:anywhere]">{info.credits}</p>
            </section>
          )}

          <Proof info={info} t={t} />
        </div>
      </div>
    </div>
  );
}

/** Qué firmó el autor y cómo comprobar que es lo que se sirve. */
function Proof({ info, t }: { info: CommunityInfo; t: Dictionary }) {
  const g = t.studio.game;
  const files = `${ORIGINS.gamesOrigin ?? ""}${buildBase(info.slug, info.build)}_sgh/files.txt`;
  return (
    <section aria-labelledby="firma" className="mt-9">
      <h2 id="firma" className="heading text-xl">
        {g.proofTitle}
      </h2>
      <p className="mt-3 max-w-[66ch] text-muted">{FAKE_STUDIO ? g.simulated : g.proofBody}</p>
      <dl className="mt-4 divide-y divide-line border-y border-line text-sm">
        <Hash label={g.proofBuild} value={info.build} />
        <Hash label={g.proofMeta} value={info.meta} />
        <Fact label={g.proofVersion}>{info.version}</Fact>
        {!FAKE_STUDIO && (
          <>
            <Fact label={g.proofTx}>{info.tx ? <Ext href={explorerTxUrl(info.tx)}>{shortAddress(info.tx, 8)}</Ext> : g.proofTxNone}</Fact>
            {STUDIO_ADDRESS && (
              <Fact label={g.proofContract}>
                <Ext href={explorerContractUrl(STUDIO_ADDRESS)}>{shortAddress(STUDIO_ADDRESS, 6)}</Ext>
              </Fact>
            )}
          </>
        )}
        <Fact label={g.proofList}>
          <Ext href={files}>files.txt</Ext>
        </Fact>
      </dl>
      {!FAKE_STUDIO && (
        <>
          <p className="mt-4 max-w-[66ch] text-sm text-muted">{g.proofHow}</p>
          <pre className="no-scrollbar mt-2 overflow-x-auto rounded-(--radius-control) bg-surface px-4 py-3 text-sm">pnpm verify:game {info.slug}</pre>
        </>
      )}
    </section>
  );
}

function Hash({ label, value }: { label: string; value: string }) {
  return (
    <Fact label={label}>
      <code className="break-all text-[0.8125rem]">{value}</code>
    </Fact>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-x-6 gap-y-0.5 py-3.5 sm:grid-cols-[10rem_1fr]">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="min-w-0 max-w-[62ch] [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-3.5">
      <dt className="shrink-0 text-muted">{label}</dt>
      <dd className="min-w-0 text-right [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

/** Los links del autor llevan `ugc`: el hub no los recomienda. */
function Ext({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer nofollow ugc" className="link">
      {children}
    </a>
  );
}
