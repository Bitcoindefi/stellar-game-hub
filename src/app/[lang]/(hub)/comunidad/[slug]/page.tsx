import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GameStage } from "@/components/games/GameStage";
import { ScreenGallery } from "@/components/games/ScreenGallery";
import { Link } from "@/components/i18n/Link";
import { IconPlay } from "@/components/shell/icons";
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
    <>
      <GameStage game={game} sizes="(min-width: 1472px) 1408px, 100vw" className="md:max-h-[calc(100svh-7.5rem)] md:min-h-80">
        <p className="text-sm font-semibold text-muted">
          {t.studio.name}
          {" · "}
          {genreLabel(game.genres[0], lang)}
        </p>
        <h1 className="title mt-1 text-[clamp(2.25rem,9.5vw,3rem)] [overflow-wrap:anywhere] lg:text-[3.5rem]">{game.title}</h1>
        <p className="mt-1.5 max-w-[52ch] text-[1.0625rem] leading-snug text-muted [overflow-wrap:anywhere]">{game.tagline}</p>
        <div className="mt-3.5 flex flex-wrap items-center gap-x-5 gap-y-2">
          <Link href={`/play/${game.id}`} className="btn btn-primary btn-lg min-w-44 max-sm:w-full">
            <IconPlay size={18} />
            {t.common.play}
          </Link>
          <span className="text-sm font-semibold">{t.game.by(game.author.name)}</span>
        </div>
      </GameStage>

      <div className="mt-10 grid gap-x-14 gap-y-12 md:mt-16 lg:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="min-w-0">
          <section aria-labelledby="que-es">
            <h2 id="que-es" className="heading text-[1.625rem] md:text-[2rem]">
              {t.game.overview}
            </h2>
            <p className="mt-4 max-w-[68ch] whitespace-pre-line text-lg leading-relaxed text-muted [overflow-wrap:anywhere]">{game.description}</p>
          </section>

          <section aria-labelledby="capturas" className="mt-12 md:mt-16">
            <h2 id="capturas" className="heading mb-4 text-[1.625rem]">
              {t.game.screenshots}
            </h2>
            <ScreenGallery title={game.title} images={info.images} />
          </section>
        </div>

        <aside className="min-w-0">
          <h2 className="heading text-lg">{t.game.playTitle}</h2>
          <dl className="mt-1">
            <Fact label={t.game.controls}>{game.controls}</Fact>
            <Fact label={t.studio.game.players}>{t.studio.publish.playersOptions[info.players]}</Fact>
            {game.touch && <Fact label={t.game.touch}>{{ yes: t.game.touchYes, partial: t.game.touchPartial, no: t.game.touchNo }[game.touch]}</Fact>}
            <Fact label={t.game.screen}>{{ any: t.game.orientationAny, landscape: t.game.orientationLandscape, portrait: t.game.orientationPortrait }[game.orientation]}</Fact>
            <Fact label={t.game.how}>{t.studio.game.isolated}</Fact>
            <Fact label={t.game.saves}>{t.studio.game.saves}</Fact>
          </dl>
        </aside>
      </div>

      {/* La letra chica, toda junta y al final: de quién es, qué firmó y cómo comprobarlo. */}
      <section aria-labelledby="letra-chica" className="mt-16 md:mt-24">
        <h2 id="letra-chica" className="heading mb-4 text-[1.625rem]">
          {t.ux.game.smallPrint}
        </h2>
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <div>
            <dl className="infobox px-5 py-1 text-sm">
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
            {info.credits && (
              <section aria-labelledby="de-otros" className="mt-6">
                <h3 id="de-otros" className="heading text-lg">
                  {t.studio.game.credits}
                </h3>
                <p className="mt-1.5 max-w-[70ch] whitespace-pre-line text-[0.9375rem] text-muted [overflow-wrap:anywhere]">{info.credits}</p>
              </section>
            )}
            <div className="mt-4">
              <ReportButton slug={info.slug} id={game.id} />
            </div>
          </div>
          <Proof info={info} t={t} />
        </div>
      </section>
    </>
  );
}

/** Qué firmó el autor y cómo comprobar que es lo que se sirve. */
function Proof({ info, t }: { info: CommunityInfo; t: Dictionary }) {
  const g = t.studio.game;
  const files = `${ORIGINS.gamesOrigin ?? ""}${buildBase(info.slug, info.build)}_sgh/files.txt`;
  return (
    <section aria-labelledby="firma" className="infobox px-5 py-4">
      <h3 id="firma" className="heading text-lg">
        {g.proofTitle}
      </h3>
      <p className="mt-1.5 max-w-[66ch] border-0 text-[0.9375rem] text-muted">{FAKE_STUDIO ? g.simulated : g.proofBody}</p>
      <dl className="mt-3 border-0">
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
          <p className="max-w-[66ch] pt-3 text-sm text-muted">{g.proofHow}</p>
          <pre className="no-scrollbar mt-2 overflow-x-auto rounded-(--radius-control) border-0 bg-on px-4 py-3 text-sm text-on-ink">pnpm verify:game {info.slug}</pre>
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
    <div className="border-b border-line py-3 last:border-0">
      <dt className="text-sm font-semibold">{label}</dt>
      <dd className="mt-0.5 text-[0.9375rem] leading-snug text-muted [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-3">
      <dt className="shrink-0 text-muted">{label}</dt>
      <dd className="min-w-0 text-right font-medium [overflow-wrap:anywhere]">{children}</dd>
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
