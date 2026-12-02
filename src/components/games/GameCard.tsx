"use client";

import type { GameManifest } from "@/lib/games/types";
import { genreLabel, localize } from "@/lib/games/i18n";
import { useLang, useT } from "@/components/i18n/I18nProvider";
import { Link } from "@/components/i18n/Link";
import { CoverArt } from "./CoverArt";
import { RowScroller } from "./RowScroller";

/** Lo que el juego pide para empezar, o "Gratis" si no usa wallet. */
export function useWalletLabel() {
  const t = useT();
  return (game: GameManifest) => (game.stellar ? t.wallet[game.stellar.wallet] : t.common.free);
}

/**
 * Card de la tienda, vertical como las de un launcher: la captura, el género
 * en chico, el título y qué pide para jugar.
 */
export function GameCard({
  game,
  footer,
  rank,
  priority,
}: {
  game: GameManifest;
  /** Reemplaza la última línea (la biblioteca muestra partidas y récord). */
  footer?: React.ReactNode;
  /** Puesto en un podio. Sólo para listas que de verdad tienen orden. */
  rank?: number;
  priority?: boolean;
}) {
  const lang = useLang();
  const t = useT();
  const walletLabel = useWalletLabel();
  const g = localize(game, lang);

  return (
    <Link href={`/games/${g.id}`} className="group block w-full rounded-(--radius-screen) outline-offset-4">
      <div className="relative aspect-[3/4] overflow-hidden rounded-(--radius-screen) bg-surface-2">
        <CoverArt game={g} shape="tall" priority={priority} />
        <span aria-hidden="true" className="absolute inset-0 bg-white/0 transition-colors duration-150 group-hover:bg-white/10" />
        {rank !== undefined && (
          <span
            aria-label={t.common.rank(rank)}
            className="score absolute left-2 top-2 grid h-7 min-w-7 place-items-center rounded-[4px] bg-black/75 px-1.5 text-sm text-white backdrop-blur"
          >
            {rank}
          </span>
        )}
      </div>
      <p className="mt-2.5 truncate text-xs text-faint">{genreLabel(g.genres[0], lang)}</p>
      <p className="heading mt-0.5 truncate text-sm">{g.title}</p>
      {footer ?? <p className="mt-1 truncate text-xs text-muted">{walletLabel(g)}</p>}
    </Link>
  );
}

/** Fila con scroll horizontal y flechas, como las de una tienda. */
export function GameRow({
  title,
  subtitle,
  games,
  ranked,
  href,
}: {
  title: string;
  subtitle?: string;
  games: GameManifest[];
  ranked?: boolean;
  /** Si hay, el título es un link a la lista completa. */
  href?: string;
}) {
  if (games.length === 0) return null;
  return (
    <RowScroller title={title} subtitle={subtitle} href={href}>
      {games.map((g, i) => (
        <li key={g.id} className="w-[40vw] max-w-44 shrink-0 snap-start sm:w-44 xl:w-48 xl:max-w-48">
          <GameCard game={g} rank={ranked ? i + 1 : undefined} />
        </li>
      ))}
    </RowScroller>
  );
}

/** Grilla de cards, para el catálogo y la biblioteca. */
export function GameGrid({ children, dense }: { children: React.ReactNode; dense?: boolean }) {
  return (
    <ul
      className={`grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 ${dense ? "lg:grid-cols-4" : "lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6"}`}
    >
      {children}
    </ul>
  );
}

/**
 * Lista compacta: miniatura, título y una línea de dato. Para las columnas de
 * "los más..." de la tienda.
 */
export function GameList({ title, games, ranked, href }: { title: string; games: GameManifest[]; ranked?: boolean; href?: string }) {
  const lang = useLang();
  const t = useT();
  const walletLabel = useWalletLabel();
  if (games.length === 0) return null;

  return (
    <section>
      <div className="mb-3 flex h-8 items-center justify-between gap-3">
        <h2 className="heading text-base">{title}</h2>
        {href && (
          <Link href={href} className="btn btn-outline btn-sm">
            {t.common.viewAll}
          </Link>
        )}
      </div>
      <ol className="-mx-2">
        {games.map((game, i) => {
          const g = localize(game, lang);
          return (
            <li key={g.id}>
              <Link href={`/games/${g.id}`} className="flex items-center gap-3 rounded-(--radius-screen) p-2 transition-colors hover:bg-surface-2">
                {ranked && <span className="score w-4 shrink-0 text-center text-sm text-faint">{i + 1}</span>}
                <span className="aspect-[3/4] w-11 shrink-0 overflow-hidden rounded-[4px] bg-surface-2">
                  <CoverArt game={g} shape="tall" alt="" />
                </span>
                <span className="min-w-0">
                  <span className="heading block truncate text-sm">{g.title}</span>
                  <span className="mt-0.5 block truncate text-xs text-muted">
                    {genreLabel(g.genres[0], lang)}, {walletLabel(g).toLowerCase()}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
