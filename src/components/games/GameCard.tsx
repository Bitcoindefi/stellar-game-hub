import Link from "next/link";
import type { GameManifest } from "@/lib/games/types";
import { CoverArt } from "./CoverArt";

export function GameCard({ game, footer, rank }: { game: GameManifest; footer?: React.ReactNode; rank?: number }) {
  return (
    <Link href={`/games/${game.id}`} className="group block w-full">
      <div className="relative aspect-[3/4] overflow-hidden rounded-xl bg-surface-2">
        <CoverArt game={game} className="transition-transform duration-300 group-hover:scale-[1.04]" />
        <span className="absolute inset-0 rounded-xl ring-1 ring-inset ring-white/10 group-hover:ring-white/30" />
        {game.stellar ? (
          <span className="absolute left-2 top-2 rounded-md bg-accent px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-accent-ink">
            En Stellar
          </span>
        ) : (
          game.origin === "third-party" && (
            <span className="absolute left-2 top-2 rounded-md bg-black/60 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur">
              Código abierto
            </span>
          )
        )}
        {rank !== undefined && (
          <span className="absolute bottom-2 left-2 grid h-9 w-9 place-items-center rounded-full bg-black/70 font-mono text-base font-black text-accent backdrop-blur">
            {rank}
          </span>
        )}
      </div>
      <p className="mt-3 truncate text-[11px] font-semibold uppercase tracking-wider text-faint">{game.genres.join(" · ")}</p>
      <p className="mt-0.5 truncate font-bold leading-tight">{game.title}</p>
      {footer ?? <p className="mt-1 text-sm font-semibold text-muted">Gratis</p>}
    </Link>
  );
}

/** Fila con scroll horizontal, como las de una tienda. */
export function GameRow({
  title,
  subtitle,
  games,
  ranked,
}: {
  title: string;
  subtitle?: string;
  games: GameManifest[];
  ranked?: boolean;
}) {
  if (games.length === 0) return null;
  return (
    <section className="mt-12">
      <div className="mb-4">
        <h2 className="text-lg font-extrabold tracking-tight">{title}</h2>
        {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
      </div>
      <div className="no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 md:mx-0 md:scroll-px-0 md:px-0">
        {games.map((g, i) => (
          <div key={g.id} className="w-40 shrink-0 snap-start sm:w-48 lg:w-52">
            <GameCard game={g} rank={ranked ? i + 1 : undefined} />
          </div>
        ))}
      </div>
    </section>
  );
}
