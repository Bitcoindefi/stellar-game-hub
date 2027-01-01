"use client";

import { useMemo } from "react";
import type { GameManifest } from "@/lib/games/types";
import { rankMap } from "@/lib/games/rank";
import { localize } from "@/lib/games/i18n";
import { needsAgeGate } from "@/lib/games/labels";
import { trailerFor } from "@/lib/games/trailers";
import { useRemovedGames, useVisibleGames } from "@/lib/takedowns/client";
import { useLang, useT } from "@/components/i18n/I18nProvider";
import { Link } from "@/components/i18n/Link";
import { IconPlay } from "@/components/shell/icons";
import { CoverArt } from "./CoverArt";
import { TapTrailer } from "./TapTrailer";
import { Trailer } from "./Trailer";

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
        <span title={t.chip.adultLabel} aria-label={t.chip.adultLabel} className="score shrink-0 rounded-full bg-on px-1.5 text-[0.6875rem] leading-[1.35rem] text-on-ink">
          {t.chip.adult}
        </span>
      )}
    </span>
  );
}

/** El ícono de un juego: una ventana chica al centro de su tapa. */
export function GameIcon({ game, size = "md" }: { game: GameManifest; size?: "sm" | "md" | "lg" }) {
  const box = { sm: "h-10 w-10 rounded-[8px]", md: "h-16 w-16", lg: "h-[4.5rem] w-[4.5rem]" }[size];
  return (
    <span className={`ventana block shrink-0 ${box}`}>
      <CoverArt game={game} shape="tall" alt="" />
    </span>
  );
}

/** La ficha de un juego: se aprieta y se juega. */
export function PlayToken({ game, className = "" }: { game: GameManifest; className?: string }) {
  const t = useT();
  return (
    <Link href={`/play/${game.id}`} className={`ficha ${className}`} aria-label={t.common.playGame(game.title)}>
      <IconPlay />
    </Link>
  );
}

/** Fila de lista: ícono, título, qué es, y la ficha a la derecha. */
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
    <div className="flex items-center gap-3 py-2.5">
      {rank !== undefined && (
        <span aria-label={t.common.rank(rank)} className="cifra w-7 shrink-0 text-center text-xl">
          {rank}
        </span>
      )}
      <Link href={`/games/${g.id}`} className="flex min-w-0 flex-1 items-center gap-3.5 rounded-(--radius-screen)">
        <GameIcon game={g} />
        <span className="min-w-0">
          <span className="heading block truncate pt-0.5 text-[1.0625rem]">{g.title}</span>
          {detail !== undefined ? (
            <span className="mt-0.5 block truncate text-sm text-muted">{detail}</span>
          ) : g.chain ? (
            <GameTagLine game={g} compact={compact} wrap className="mt-0.5 text-sm text-muted" />
          ) : (
            <span className="mt-0.5 line-clamp-2 text-sm leading-snug text-muted">{g.tagline}</span>
          )}
        </span>
      </Link>
      <PlayToken game={g} className="shrink-0" />
    </div>
  );
}

/**
 * Lista de filas, en una o más columnas. Con `ranked`, el puesto sale del orden
 * de la lista que llega (o de `rankOf`), no de lo que queda visible: una baja no
 * le cambia el puesto a nadie.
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
    <ul className={columns ? "grid grid-cols-1 gap-x-10 md:grid-cols-2 xl:grid-cols-3" : ""}>
      {visible.map((g) => (
        <li key={g.id}>
          <GameListRow game={g} rank={rankFor(g.id)} detail={detail?.(g)} compact={compact} />
        </li>
      ))}
    </ul>
  );
}

/**
 * Un juego en la tienda: su ventana, con la ficha en la muesca de la esquina, y
 * abajo el título y qué es. La ventana lleva a la página del juego; la ficha,
 * derecho a jugar. Si hay tráiler, la ventana lo muestra al pasar el mouse o
 * llegar con el teclado; donde no hay mouse, con un botón en la otra esquina.
 */
export function GameCard({
  game,
  footer,
  rank,
  priority,
  compact,
  sizes,
  big,
  wide,
}: {
  game: GameManifest;
  /** Reemplaza la última línea (la biblioteca muestra partidas y récord). */
  footer?: React.ReactNode;
  /** Puesto en un podio. Sólo para listas que de verdad tienen orden. */
  rank?: number;
  priority?: boolean;
  /** Bajo un título de Web3: la etiqueta no repite "Web3". */
  compact?: boolean;
  sizes?: string;
  /** La pieza grande de un estante: ocupa cuatro lugares y su ventana llega hasta donde llegan los otros. */
  big?: boolean;
  /** Ocupa dos lugares de ancho: el título acompaña. */
  wide?: boolean;
}) {
  const lang = useLang();
  const t = useT();
  const removed = useRemovedGames();
  const g = localize(game, lang);
  const trailer = trailerFor(g);
  if (removed.has(game.id)) return null;

  return (
    <article className={`relative ${big ? "lg:grid lg:h-full lg:grid-rows-[minmax(0,1fr)_auto]" : ""}`}>
      <Link href={`/games/${g.id}`} className={`block rounded-(--radius-screen) ${big ? "lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:grid lg:grid-rows-subgrid" : ""}`}>
        <span className={`ventana ventana-der block aspect-video ${big ? "lg:aspect-auto" : ""}`}>
          <CoverArt game={g} alt="" priority={priority} sizes={sizes ?? (big || wide ? "(min-width: 768px) 640px, 78vw" : undefined)} />
          {trailer && <Trailer id={g.id} files={trailer} mode="hover" />}
          {rank !== undefined && (
            <span aria-label={t.common.rank(rank)} className="cifra absolute left-0 top-0 z-[2] grid h-12 min-w-12 place-items-center rounded-br-[22px] bg-bg pr-1 text-2xl text-text">
              {rank}
            </span>
          )}
        </span>
        <span className="block">
          <span className={`heading mt-3 block pr-2 ${big || wide ? "text-[1.1875rem] lg:text-[2rem]" : "text-[1.1875rem]"}`}>{g.title}</span>
          {footer === undefined && <span className={`mt-1 line-clamp-2 leading-snug text-muted ${big || wide ? "text-[0.9375rem] lg:text-lg lg:leading-snug" : "text-[0.9375rem]"}`}>{g.tagline}</span>}
        </span>
      </Link>
      {/* Mide lo mismo que la ventana, para apoyar la muesca en su esquina sin meter un link adentro de otro. */}
      <span
        className={`pointer-events-none absolute inset-x-0 top-0 block aspect-video overflow-hidden rounded-t-(--radius-screen) ${big ? "lg:relative lg:col-start-1 lg:row-start-1 lg:aspect-auto" : ""}`}
      >
        {trailer && <TapTrailer trailer={trailer} title={g.title} />}
        <span className="muesca muesca-der pointer-events-auto">
          <PlayToken game={g} />
        </span>
      </span>
      {footer ?? (g.chain && <GameTagLine game={g} compact={compact} wrap className="mt-1 text-sm text-text" />)}
    </article>
  );
}

/** Título de sección con un link opcional a la derecha. */
export function SectionHeader({ title, subtitle, href, hrefLabel }: { title: string; subtitle?: string; href?: string; hrefLabel?: string }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4 md:mb-5">
      <div className="min-w-0">
        <h2 className="heading text-[1.625rem] md:text-[2rem]">{title}</h2>
        {subtitle && <p className="mt-1.5 max-w-[64ch] text-[0.9375rem] text-muted">{subtitle}</p>}
      </div>
      {href && hrefLabel && (
        <Link href={href} className="btn btn-get shrink-0">
          {hrefLabel}
        </Link>
      )}
    </div>
  );
}

/** Cuántos por fila en pantallas anchas, según cuántos son. */
function shelfColumns(count: number) {
  if (count % 3 === 0) return "lg:grid-cols-3";
  return count === 5 ? "lg:grid-cols-5" : "lg:grid-cols-4";
}

/**
 * Un estante: el título y sus juegos en ventanas. En el celular las ventanas
 * van en un carril que se desliza y deja ver la que sigue; en pantallas anchas
 * entran todas en una fila, de tres o de cuatro según cuántas son.
 */
export function GameShelf({
  title,
  subtitle,
  games,
  ranked,
  href,
  compact,
  lead,
  extra,
  beside = false,
}: {
  title: string;
  subtitle?: string;
  games: GameManifest[];
  ranked?: boolean;
  /** Link a la lista completa. */
  href?: string;
  /** Un estante de Web3: las etiquetas no repiten "Web3". */
  compact?: boolean;
  /** "one": el primero ocupa cuatro lugares, y son cinco piezas en total. "pair": los dos primeros, dos lugares cada uno. */
  lead?: "one" | "pair";
  /** Una pieza más al final de la fila (la ventana vacía de "tu juego acá"). */
  extra?: React.ReactNode;
  /** Va al lado de otra cosa, que ya pone el margen: de a tres en pantallas anchas. */
  beside?: boolean;
}) {
  const t = useT();
  const visible = useVisibleGames(games);
  // El puesto es el de la lista original: en el podio de un hackathon, sacar
  // un juego no sube a los que estaban debajo.
  const ranks = useMemo(() => rankMap(games), [games]);
  const count = visible.length + (extra ? 1 : 0);
  if (count === 0) return null;
  const columns = beside ? "xl:grid-cols-3" : shelfColumns(lead ? 4 : count);
  return (
    <section className={beside ? "min-w-0" : "mt-14 md:mt-20"}>
      <SectionHeader title={title} subtitle={subtitle} href={href} hrefLabel={t.common.viewAll} />
      <ul className={`no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 pb-1 md:mx-0 md:grid md:grid-cols-2 md:gap-x-6 md:gap-y-9 md:overflow-visible md:px-0 ${columns}`}>
        {visible.map((g, i) => (
          <li key={g.id} className={`w-[78vw] max-w-80 shrink-0 snap-start md:w-auto md:max-w-none ${lead === "one" && i === 0 ? "md:col-span-2 lg:row-span-2" : lead === "pair" && i < 2 ? "lg:col-span-2" : ""}`}>
            <GameCard game={g} rank={ranked ? ranks.get(g.id) : undefined} compact={compact} big={lead === "one" && i === 0} wide={lead === "pair" && i < 2} />
          </li>
        ))}
        {extra && <li className="w-[78vw] max-w-80 shrink-0 snap-start md:w-auto md:max-w-none">{extra}</li>}
      </ul>
    </section>
  );
}

/** Grilla de ventanas, para el catálogo y la biblioteca. */
export function GameGrid({ children }: { children: React.ReactNode; dense?: boolean }) {
  return <ul className="grid grid-cols-1 gap-x-6 gap-y-9 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{children}</ul>;
}
