import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GameCard, GameGrid } from "@/components/games/GameCard";
import { GameProgressPanel } from "@/components/games/GameProgressPanel";
import { CoverArt } from "@/components/games/CoverArt";
import { ScreenGallery } from "@/components/games/ScreenGallery";
import { games, getGame, relatedGames } from "@/lib/games/catalog";
import { ORIENTATION_LABEL } from "@/lib/games/labels";
import { galleryImages, primaryImage } from "@/lib/games/screens";
import { isExternal, type GameManifest } from "@/lib/games/types";
import { SITE_NAME, SITE_URL } from "@/lib/site";

export function generateStaticParams() {
  return games.map((g) => ({ id: g.id }));
}

export async function generateMetadata({ params }: PageProps<"/games/[id]">): Promise<Metadata> {
  const { id } = await params;
  const game = getGame(id);
  if (!game) return {};
  const image = primaryImage(game);
  const description = `${game.tagline} ${game.description}`.slice(0, 200);
  return {
    title: game.title,
    description,
    alternates: { canonical: `/games/${game.id}` },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale: "es_AR",
      url: `/games/${game.id}`,
      title: `${game.title} en ${SITE_NAME}`,
      description: game.tagline,
      // Sin captura, hereda la imagen general del sitio.
      ...(image ? { images: [{ url: image, alt: `Captura de ${game.title}` }] } : {}),
    },
    twitter: { card: "summary_large_image", title: game.title, description: game.tagline },
  };
}

export default async function GamePage({ params }: PageProps<"/games/[id]">) {
  const { id } = await params;
  const game = getGame(id);
  if (!game) notFound();

  const images = galleryImages(game);
  const related = relatedGames(game);
  const blocked = game.embeddable === false;
  const playLabel = blocked ? "Abrir el juego" : "Jugar ahora";

  return (
    <div className="mx-auto max-w-6xl">
      <JsonLd game={game} />

      <nav aria-label="Ruta" className="mb-4 text-sm text-muted">
        <Link href="/" className="hover:text-text">
          Tienda
        </Link>
        <span aria-hidden="true" className="mx-2 text-faint">
          /
        </span>
        <Link href={`/explorar?genero=${encodeURIComponent(game.genres[0])}`} className="hover:text-text">
          {game.genres[0]}
        </Link>
      </nav>

      <div className="grid gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0">
          {images.length > 0 ? (
            <ScreenGallery title={game.title} images={images} />
          ) : (
            <div className="aspect-video overflow-hidden rounded-(--radius-screen) ring-1 ring-white/10">
              <CoverArt game={game} variant="hero" priority />
            </div>
          )}
        </div>

        <aside className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <div className="lg:sticky lg:top-24">
            <h1 className="marquee text-[clamp(2.5rem,10vw,4rem)]">{game.title}</h1>
            <p className="mt-3 text-lg leading-snug text-text/85">{game.tagline}</p>

            <ul className="mt-4 flex flex-wrap gap-2">
              {game.genres.map((genre) => (
                <li key={genre}>
                  <Link
                    href={`/explorar?genero=${encodeURIComponent(genre)}`}
                    className="block rounded-full bg-surface-2 px-3 py-1 text-[0.8125rem] font-semibold text-muted hover:bg-surface-3 hover:text-text"
                  >
                    {genre}
                  </Link>
                </li>
              ))}
            </ul>

            <Link
              href={`/play/${game.id}`}
              className="mt-6 hidden rounded-lg bg-accent py-3.5 text-center text-base font-bold text-accent-ink hover:brightness-95 md:block"
            >
              {playLabel}
            </Link>
            <p className="mt-2 hidden text-center text-[0.8125rem] text-faint md:block">Gratis, sin instalar nada.</p>

            <GameProgressPanel game={game} mode="stats" />

            <div className="mt-6 hidden border-t border-line pt-5 lg:block">
              <Credits game={game} compact />
            </div>
          </div>
        </aside>

        <div className="min-w-0">
          <p className="max-w-[68ch] text-base leading-relaxed">{game.description}</p>

          <section className="mt-9">
            <h2 className="heading text-xl">Antes de jugar</h2>
            <dl className="mt-3 divide-y divide-line border-y border-line">
              <Fact label="Cómo se abre">
                {blocked
                  ? "En una pestaña nueva: su sitio no permite abrirse adentro del hub."
                  : isExternal(game)
                    ? "Acá adentro del hub, corriendo desde su propio sitio."
                    : "Acá adentro del hub."}
              </Fact>
              {game.stellar && (
                <Fact label="Wallet">
                  {
                    {
                      required: "Necesitás una wallet de Stellar para jugar.",
                      optional: "Podés jugar sin wallet; conectarla suma lo que el juego hace on-chain.",
                      none: "No hace falta.",
                    }[game.stellar.wallet]
                  }
                </Fact>
              )}
              {game.stellar && (
                <Fact label="Red">
                  {
                    {
                      testnet: "Testnet: nada usa dinero real.",
                      mainnet: "Mainnet: los activos y las transacciones son reales.",
                      "sin confirmar": "Sin confirmar. Revisá qué te pide firmar antes de aceptar.",
                    }[game.stellar.network]
                  }
                </Fact>
              )}
              <Fact label="Controles">{game.controls}</Fact>
              <Fact label="Pantalla">{ORIENTATION_LABEL[game.orientation]}</Fact>
              {!game.sdk && (
                <Fact label="Puntajes">
                  {isExternal(game)
                    ? "Quedan en el juego: todavía no los reporta al hub."
                    : "Este juego no reporta puntajes al hub."}
                </Fact>
              )}
            </dl>
          </section>

          {game.stellar && game.stellar.features.length > 0 && (
            <section className="mt-9">
              <h2 className="heading text-xl">Qué hace con Stellar</h2>
              <ul className="mt-3 flex flex-wrap gap-2">
                {game.stellar.features.map((f) => (
                  <li key={f} className="rounded-full border border-line px-3.5 py-1.5 text-sm">
                    {f}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {game.achievements.length > 0 && (
            <section className="mt-9">
              <h2 className="heading mb-3 text-xl">Logros</h2>
              <GameProgressPanel game={game} mode="achievements" />
            </section>
          )}

          <section className="mt-9 lg:hidden">
            <h2 className="heading mb-3 text-xl">Ficha</h2>
            <Credits game={game} />
          </section>
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-14">
          <h2 className="heading mb-4 text-2xl">Si te gustó {game.title}</h2>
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
      <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom,0px))] z-20 flex items-center gap-3 border-t border-line bg-bg/95 px-4 py-2.5 backdrop-blur md:hidden">
        <div className="min-w-0 flex-1">
          <p className="heading truncate text-base">{game.title}</p>
          <p className="truncate text-xs text-muted">Gratis, sin instalar nada</p>
        </div>
        <Link href={`/play/${game.id}`} className="shrink-0 rounded-lg bg-accent px-6 py-2.5 text-base font-bold text-accent-ink">
          {blocked ? "Abrir" : "Jugar"}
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
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="max-w-[60ch]">{children}</dd>
    </div>
  );
}

/** Quién lo hizo, de dónde sale y bajo qué licencia. */
function Credits({ game, compact }: { game: GameManifest; compact?: boolean }) {
  return (
    <dl className={compact ? "space-y-3 text-sm" : "divide-y divide-line border-y border-line"}>
      <Credit compact={compact} label="Autor">
        {game.author.url ? <Ext href={game.author.url}>{game.author.name}</Ext> : game.author.name}
      </Credit>
      {game.source && (
        <Credit compact={compact} label="De dónde sale">
          {game.source}
        </Credit>
      )}
      <Credit compact={compact} label="Licencia">
        {game.licenseUrl ? <Ext href={game.licenseUrl}>{game.license}</Ext> : game.license}
      </Credit>
      {(game.websiteUrl || game.repoUrl) && (
        <Credit compact={compact} label="Links">
          <span className="flex flex-wrap gap-x-5 gap-y-1">
            {game.websiteUrl && <Ext href={game.websiteUrl}>Sitio del juego</Ext>}
            {game.repoUrl && <Ext href={game.repoUrl}>Código fuente</Ext>}
          </span>
        </Credit>
      )}
    </dl>
  );
}

function Credit({ label, compact, children }: { label: string; compact?: boolean; children: React.ReactNode }) {
  if (!compact) return <Fact label={label}>{children}</Fact>;
  return (
    <div>
      <dt className="text-[0.8125rem] text-muted">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function Ext({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="underline decoration-line underline-offset-4 hover:decoration-accent">
      {children}
    </a>
  );
}

/** Datos estructurados para buscadores (schema.org/VideoGame). */
function JsonLd({ game }: { game: GameManifest }) {
  const image = primaryImage(game);
  const data = {
    "@context": "https://schema.org",
    "@type": "VideoGame",
    name: game.title,
    description: game.description,
    url: `${SITE_URL}/games/${game.id}`,
    genre: game.genres,
    gamePlatform: "Web browser",
    applicationCategory: "Game",
    operatingSystem: "Any",
    inLanguage: "es",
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
