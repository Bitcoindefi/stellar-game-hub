import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CoverArt } from "@/components/games/CoverArt";
import { GameProgressPanel } from "@/components/games/GameProgressPanel";
import { games, getGame } from "@/lib/games/catalog";

export function generateStaticParams() {
  return games.map((g) => ({ id: g.id }));
}

export async function generateMetadata({ params }: PageProps<"/games/[id]">): Promise<Metadata> {
  const { id } = await params;
  const game = getGame(id);
  return game ? { title: game.title, description: game.tagline } : {};
}

export default async function GamePage({ params }: PageProps<"/games/[id]">) {
  const { id } = await params;
  const game = getGame(id);
  if (!game) notFound();

  return (
    <div className="mx-auto max-w-6xl">
      <div className="relative aspect-[16/9] overflow-hidden rounded-2xl sm:aspect-[16/6]">
        <CoverArt game={game} variant="hero" />
        <div className="absolute inset-0 bg-gradient-to-t from-bg via-bg/30 to-transparent" />
      </div>

      <div className="relative -mt-16 grid gap-8 px-1 sm:-mt-24 lg:grid-cols-[1fr_320px]">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">{game.genres.join(" · ")}</p>
          <h1 className="mt-2 text-4xl font-black tracking-tight sm:text-5xl">{game.title}</h1>
          <p className="mt-3 text-lg text-muted">{game.tagline}</p>
          <p className="mt-6 max-w-2xl leading-relaxed">{game.description}</p>

          <dl className="mt-8 grid max-w-2xl gap-x-8 gap-y-4 text-sm sm:grid-cols-2">
            <Info label="Controles" value={game.controls} />
            <Info label="Pantalla" value={{ any: "Cualquier orientación", landscape: "Horizontal", portrait: "Vertical" }[game.orientation]} />
            <Info
              label="Autor"
              value={
                game.author.url ? (
                  <a href={game.author.url} target="_blank" rel="noreferrer" className="underline decoration-line underline-offset-4 hover:text-accent">
                    {game.author.name}
                  </a>
                ) : (
                  game.author.name
                )
              }
            />
            <Info
              label="Licencia"
              value={
                game.licenseUrl ? (
                  <a href={game.licenseUrl} target="_blank" rel="noreferrer" className="underline decoration-line underline-offset-4 hover:text-accent">
                    {game.license}
                  </a>
                ) : (
                  game.license
                )
              }
            />
          </dl>

          {game.achievements.length > 0 && (
            <section className="mt-10">
              <h2 className="mb-3 text-lg font-extrabold tracking-tight">Logros</h2>
              <GameProgressPanel game={game} mode="achievements" />
            </section>
          )}
        </div>

        <aside className="lg:pt-24">
          <div className="sticky top-20 rounded-2xl border border-line bg-surface p-5">
            <p className="text-sm font-semibold text-muted">Gratis</p>
            <Link
              href={`/play/${game.id}`}
              className="mt-3 block rounded-lg bg-accent py-3 text-center text-sm font-extrabold text-accent-ink hover:brightness-95"
            >
              Jugar ahora
            </Link>
            <GameProgressPanel game={game} mode="stats" />
            {!game.sdk && (
              <p className="mt-4 text-xs text-faint">
                Este juego corre sin modificaciones y no reporta puntajes al hub.
              </p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

function Info({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wider text-faint">{label}</dt>
      <dd className="mt-1">{value}</dd>
    </div>
  );
}
