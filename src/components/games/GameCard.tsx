import Link from "next/link";
import type { GameManifest } from "@/lib/games/types";
import { CoverArt } from "./CoverArt";

export function GameCard({ game, footer }: { game: GameManifest; footer?: React.ReactNode }) {
  return (
    <Link href={`/games/${game.id}`} className="group block w-full">
      <div className="relative aspect-[3/4] overflow-hidden rounded-xl bg-surface-2">
        <CoverArt game={game} className="transition-transform duration-300 group-hover:scale-[1.04]" />
        <span className="absolute inset-0 rounded-xl ring-1 ring-inset ring-white/10 group-hover:ring-white/30" />
        {game.origin === "third-party" && (
          <span className="absolute left-2 top-2 rounded-md bg-black/60 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur">
            Código abierto
          </span>
        )}
      </div>
      <p className="mt-3 text-[11px] font-semibold uppercase tracking-wider text-faint">{game.genres.join(" · ")}</p>
      <p className="mt-0.5 font-bold leading-tight">{game.title}</p>
      {footer ?? <p className="mt-1 text-sm font-semibold text-muted">Gratis</p>}
    </Link>
  );
}

export function GameRow({ title, games }: { title: string; games: GameManifest[] }) {
  if (games.length === 0) return null;
  return (
    <section className="mt-12">
      <h2 className="mb-4 text-lg font-extrabold tracking-tight">{title}</h2>
      <div className="no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 md:mx-0 md:grid md:grid-cols-4 md:overflow-visible md:px-0 xl:grid-cols-5">
        {games.map((g) => (
          <div key={g.id} className="w-40 shrink-0 snap-start sm:w-48 md:w-auto">
            <GameCard game={g} />
          </div>
        ))}
      </div>
    </section>
  );
}
