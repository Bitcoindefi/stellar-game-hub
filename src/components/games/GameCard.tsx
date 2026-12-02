import Link from "next/link";
import type { GameManifest } from "@/lib/games/types";
import { walletLabel } from "@/lib/games/labels";
import { CoverArt } from "./CoverArt";
import { RowScroller } from "./RowScroller";

/**
 * Card de la tienda: la captura del juego arriba, y abajo lo que hace falta
 * para decidir si abrirlo (qué es y si pide wallet).
 */
export function GameCard({
  game,
  footer,
  rank,
  priority,
}: {
  game: GameManifest;
  /** Reemplaza la línea de géneros (la biblioteca muestra partidas y récord). */
  footer?: React.ReactNode;
  /** Puesto en un podio. Sólo para listas que de verdad tienen orden. */
  rank?: number;
  priority?: boolean;
}) {
  const wallet = walletLabel(game);
  return (
    <Link href={`/games/${game.id}`} className="group block w-full outline-offset-4">
      <div className="relative aspect-[16/10] overflow-hidden rounded-(--radius-screen) bg-surface-2 ring-1 ring-white/10 transition-shadow group-hover:ring-2 group-hover:ring-accent/80">
        <CoverArt game={game} priority={priority} className="transition-transform duration-300 group-hover:scale-[1.03]" />
        {rank !== undefined && (
          <span
            aria-label={`Puesto ${rank}`}
            className="score absolute bottom-0 left-0 grid h-11 min-w-11 place-items-center rounded-tr-(--radius-panel) bg-bg px-2 text-2xl text-accent"
          >
            {rank}
          </span>
        )}
      </div>
      <p className="heading mt-2.5 truncate text-[1.0625rem]">{game.title}</p>
      {footer ?? (
        <p className="mt-0.5 flex items-baseline justify-between gap-2 text-[0.8125rem] text-muted">
          <span className="truncate">{game.genres.slice(0, 2).join(", ")}</span>
          {wallet && game.stellar?.wallet === "required" && <span className="shrink-0 text-faint">{wallet}</span>}
        </p>
      )}
    </Link>
  );
}

/** Fila con scroll horizontal, como las de una tienda. */
export function GameRow({
  title,
  subtitle,
  games,
  ranked,
  action,
}: {
  title: string;
  subtitle?: string;
  games: GameManifest[];
  ranked?: boolean;
  /** Link de "ver todos" a la derecha del título. */
  action?: { href: string; label: string };
}) {
  if (games.length === 0) return null;
  return (
    <section className="mt-12">
      <div className="mb-4 flex items-end justify-between gap-4">
        <div>
          <h2 className="heading text-2xl">{title}</h2>
          {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
        </div>
        {action && (
          <Link href={action.href} className="shrink-0 text-sm font-semibold text-muted underline decoration-line underline-offset-4 hover:text-text">
            {action.label}
          </Link>
        )}
      </div>
      <RowScroller label={title}>
        {games.map((g, i) => (
          <li key={g.id} className="w-[72vw] max-w-72 shrink-0 snap-start sm:w-64 lg:w-72">
            <GameCard game={g} rank={ranked ? i + 1 : undefined} />
          </li>
        ))}
      </RowScroller>
    </section>
  );
}

/** Grilla de cards, para el catálogo y la biblioteca. */
export function GameGrid({ children }: { children: React.ReactNode }) {
  return <ul className="grid grid-cols-2 gap-x-4 gap-y-7 md:grid-cols-3 xl:grid-cols-4">{children}</ul>;
}
