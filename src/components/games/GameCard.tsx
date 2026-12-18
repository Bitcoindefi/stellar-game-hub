"use client";

import { useMemo } from "react";
import type { GameManifest } from "@/lib/games/types";
import { rankMap } from "@/lib/games/rank";
import { genreLabel, localize } from "@/lib/games/i18n";
import { needsAgeGate } from "@/lib/games/labels";
import { useRemovedGames, useVisibleGames } from "@/lib/takedowns/client";
import { useLang, useT } from "@/components/i18n/I18nProvider";
import { Link } from "@/components/i18n/Link";
import { CoverArt } from "./CoverArt";
import { RowScroller } from "./RowScroller";

/**
 * Las etiquetas de un juego, en texto. Uno de "Juegos" dice que es gratis y
 * si tiene ranking, sin nada de cadenas. Uno Web3 dice en qué cadena y en qué
 * red corre y qué pide de wallet. `compact` saca el "Web3 ·" del principio,
 * para las listas que ya están bajo un título de Web3.
 */
export function useGameLabels() {
  const t = useT();
  return (game: GameManifest, compact = false): string[] => {
    const chain = game.chain;
    if (!chain) {
      const port = game.origin === "port" ? [t.chip.port] : [];
      return game.sdk ? [t.common.free, ...port, t.common.ranked] : [t.common.free, ...port];
    }
    const network = { testnet: t.chip.testnet, mainnet: t.chip.mainnet, "sin confirmar": t.chip.unknown }[chain.network];
    return [compact ? chain.name : t.chip.web3(chain.name), network, t.wallet[chain.wallet]];
  };
}

/**
 * La línea de etiquetas, con la marca 18+ cuando el juego la pide. `wrap` la
 * deja ocupar dos renglones en vez de cortarla, para que en un celular no se
 * pierda la red ni lo que pide de wallet.
 */
export function GameTagLine({
  game,
  className = "",
  compact = false,
  wrap = false,
}: {
  game: GameManifest;
  className?: string;
  compact?: boolean;
  wrap?: boolean;
}) {
  const t = useT();
  const labels = useGameLabels()(game, compact);
  return (
    <span className={`flex min-w-0 ${wrap ? "items-start" : "items-center"} gap-1.5 ${className}`}>
      <span className={wrap ? "line-clamp-2" : "truncate"}>{labels.join(" · ")}</span>
      {needsAgeGate(game) && (
        <span
          title={t.chip.adultLabel}
          aria-label={t.chip.adultLabel}
          className="shrink-0 rounded-[4px] border border-line px-1 text-[0.6875rem] font-semibold leading-4"
        >
          {t.chip.adult}
        </span>
      )}
    </span>
  );
}

/** Ícono cuadrado del juego, como el de una app: un recorte de su captura. */
export function GameIcon({ game, size = "md" }: { game: GameManifest; size?: "sm" | "md" | "lg" }) {
  const box = { sm: "h-10 w-10 rounded-[8px]", md: "h-16 w-16 rounded-(--radius-panel)", lg: "h-[4.5rem] w-[4.5rem] rounded-[14px]" }[size];
  return (
    <span className={`block shrink-0 overflow-hidden bg-surface-2 ${box}`}>
      <CoverArt game={game} shape="tall" alt="" />
    </span>
  );
}

/**
 * Fila de lista: ícono, título, autor y el botón de jugar a la derecha. Es la
 * forma en que una tienda de celular lista sus juegos.
 */
export function GameListRow({
  game,
  rank,
  detail,
  compact,
}: {
  game: GameManifest;
  rank?: number;
  detail?: React.ReactNode;
  compact?: boolean;
}) {
  const lang = useLang();
  const t = useT();
  const removed = useRemovedGames();
  const g = localize(game, lang);
  if (removed.has(game.id)) return null;

  return (
    <div className="flex items-center gap-3 py-3">
      {rank !== undefined && (
        <span aria-label={t.common.rank(rank)} className="score w-5 shrink-0 text-center text-muted">
          {rank}
        </span>
      )}
      <Link href={`/games/${g.id}`} className="flex min-w-0 flex-1 items-center gap-4 rounded-(--radius-panel) outline-offset-4">
        <GameIcon game={g} />
        <span className="min-w-0">
          <span className="block truncate text-base font-medium">{g.title}</span>
          {detail !== undefined ? (
            <span className="mt-0.5 block truncate text-sm text-muted">{detail}</span>
          ) : g.chain ? (
            <GameTagLine game={g} compact={compact} wrap className="mt-0.5 text-sm text-muted" />
          ) : (
            <span className="mt-0.5 block truncate text-sm text-muted">{g.author.name}</span>
          )}
        </span>
      </Link>
      <Link href={`/play/${g.id}`} className="btn btn-get shrink-0" aria-label={t.common.playGame(g.title)}>
        {t.common.play}
      </Link>
    </div>
  );
}

/**
 * Lista de filas separadas por una línea, en una o más columnas. Con
 * `ranked`, el puesto sale del orden de la lista que llega (o de `rankOf`),
 * no de lo que queda visible: una baja no le cambia el puesto a nadie.
 */
export function GameRows({
  games,
  ranked,
  rankOf,
  columns = false,
  detail,
  compact,
}: {
  games: GameManifest[];
  ranked?: boolean;
  /** El puesto de cada juego, si la lista ya viene recortada (ver GameShelf). */
  rankOf?: (id: string) => number | undefined;
  /** true reparte las filas en 2 o 3 columnas en pantallas anchas. */
  columns?: boolean;
  detail?: (game: GameManifest) => React.ReactNode;
  /** Para listas bajo un título de Web3: las etiquetas no repiten "Web3". */
  compact?: boolean;
}) {
  const visible = useVisibleGames(games);
  const ranks = useMemo(() => rankMap(games), [games]);
  const rankFor = (id: string) => (ranked ? (rankOf ? rankOf(id) : ranks.get(id)) : undefined);
  // grid-cols-1 (minmax(0, 1fr)) y no la columna implícita: con ésa, el texto
  // truncado de cada fila estiraba la grilla y en celular había scroll
  // horizontal (la biblioteca vacía medía 590 px en un iPhone de 390).
  return (
    <ul className={columns ? "grid grid-cols-1 gap-x-10 md:grid-cols-2 2xl:grid-cols-3" : ""}>
      {visible.map((g) => (
        <li key={g.id} className="border-b border-line">
          <GameListRow game={g} rank={rankFor(g.id)} detail={detail?.(g)} compact={compact} />
        </li>
      ))}
    </ul>
  );
}

/**
 * Card vertical para pantallas anchas: la captura, el título y qué pide para
 * jugar.
 */
export function GameCard({
  game,
  footer,
  rank,
  priority,
  compact,
}: {
  game: GameManifest;
  /** Reemplaza la última línea (la biblioteca muestra partidas y récord). */
  footer?: React.ReactNode;
  /** Puesto en un podio. Sólo para listas que de verdad tienen orden. */
  rank?: number;
  priority?: boolean;
  /** Bajo un título de Web3: la etiqueta no repite "Web3". */
  compact?: boolean;
}) {
  const lang = useLang();
  const t = useT();
  const removed = useRemovedGames();
  const g = localize(game, lang);
  if (removed.has(game.id)) return null;

  return (
    <Link href={`/games/${g.id}`} className="group block w-full rounded-(--radius-screen) outline-offset-4">
      <div className="relative aspect-[3/4] overflow-hidden rounded-(--radius-screen) bg-surface-2 group-hover:brightness-110">
        <CoverArt game={g} shape="tall" priority={priority} />
        {rank !== undefined && (
          <span aria-label={t.common.rank(rank)} className="score absolute left-0 top-0 grid h-8 min-w-8 place-items-center rounded-br-(--radius-screen) bg-bg px-2 text-sm">
            {rank}
          </span>
        )}
      </div>
      <p className="mt-3 truncate text-[0.9375rem] font-medium">{g.title}</p>
      <p className="mt-0.5 truncate text-[0.8125rem] text-muted">{genreLabel(g.genres[0], lang)}</p>
      {footer ?? <GameTagLine game={g} compact={compact} className="mt-1.5 text-[0.8125rem] text-text" />}
    </Link>
  );
}

/**
 * Una sección de la tienda. En celular es una lista de filas; en pantallas
 * anchas, un carril de cards con flechas. Mismo contenido, la forma que le
 * queda a cada pantalla.
 */
export function GameShelf({
  title,
  subtitle,
  games,
  ranked,
  href,
  showAll = false,
  compact,
}: {
  title: string;
  subtitle?: string;
  games: GameManifest[];
  ranked?: boolean;
  /** Link a la lista completa. */
  href?: string;
  /** true muestra todas las filas en celular en vez de las primeras cinco. */
  showAll?: boolean;
  /** Un estante de Web3: las etiquetas no repiten "Web3". */
  compact?: boolean;
}) {
  const t = useT();
  const visible = useVisibleGames(games);
  // El puesto es el de la lista original: en el podio de un hackathon, sacar
  // un juego no sube a los que estaban debajo.
  const ranks = useMemo(() => rankMap(games), [games]);
  if (visible.length === 0) return null;
  const mobileRows = showAll ? visible : visible.slice(0, 5);
  const rankOf = (id: string) => ranks.get(id);
  return (
    <>
      <section className="mt-9 lg:hidden">
        <SectionHeader title={title} subtitle={subtitle} href={href} hrefLabel={t.common.viewAll} />
        <GameRows games={mobileRows} ranked={ranked} rankOf={rankOf} compact={compact} />
      </section>
      <div className="hidden lg:block">
        <RowScroller title={title} subtitle={subtitle} href={href} hrefLabel={t.common.viewAll}>
          {visible.map((g) => (
            <li key={g.id} className="w-44 shrink-0 snap-start xl:w-48">
              <GameCard game={g} rank={ranked ? rankOf(g.id) : undefined} compact={compact} />
            </li>
          ))}
        </RowScroller>
      </div>
    </>
  );
}

/** Título de sección con un link opcional a la derecha. */
export function SectionHeader({
  title,
  subtitle,
  href,
  hrefLabel,
}: {
  title: string;
  subtitle?: string;
  href?: string;
  hrefLabel?: string;
}) {
  return (
    <div className="mb-1 flex items-end justify-between gap-4">
      <div className="min-w-0">
        <h2 className="heading text-xl">{title}</h2>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {href && hrefLabel && (
        <Link href={href} className="btn btn-get shrink-0">
          {hrefLabel}
        </Link>
      )}
    </div>
  );
}

/** Grilla de cards, para el catálogo y la biblioteca en pantallas anchas. */
export function GameGrid({ children, dense }: { children: React.ReactNode; dense?: boolean }) {
  return (
    <ul className={`grid grid-cols-2 gap-x-5 gap-y-9 sm:grid-cols-3 ${dense ? "lg:grid-cols-4" : "lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6"}`}>
      {children}
    </ul>
  );
}
