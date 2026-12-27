"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLang, useT } from "@/components/i18n/I18nProvider";
import { allGenres, chainsOf, gamesByGenre, generalGames, stellarWeb3Games, web3Genres } from "@/lib/games/catalog";
import {
  applyGeneralFilters,
  applyWeb3Filters,
  isFiltering,
  NO_GENERAL_FILTERS,
  NO_WEB3_FILTERS,
  parseGeneralFilters,
  parseWeb3Filters,
  serializeGeneralFilters,
  serializeWeb3Filters,
  type GeneralFilters,
  type Web3Filters,
} from "@/lib/games/filters";
import { genreLabel } from "@/lib/games/i18n";
import { useVisibleGames } from "@/lib/takedowns/client";
import type { GameManifest } from "@/lib/games/types";
import type { Dictionary } from "@/lib/i18n";
import type { Locale } from "@/lib/i18n/config";
import { IconSearch } from "@/components/shell/icons";
import { GameCard, GameGrid, GameRows } from "./GameCard";

type BaseFilters = { query: string; genre: string | null; chain?: string | null };

/** Todo lo que cambia entre el catálogo de "Juegos" y el de Web3. */
type Spec<F extends BaseFilters> = {
  games: GameManifest[];
  genres: string[];
  chains: string[];
  empty: F;
  parse: (params: URLSearchParams) => F;
  serialize: (filters: F) => string;
  apply: (list: GameManifest[], filters: F, lang: Locale) => GameManifest[];
  /** Los filtros de sí o no, con su texto. */
  toggles: (t: Dictionary) => { key: keyof F & string; label: string }[];
  /** true en Web3: la página ya lo dice, las etiquetas no repiten "Web3". */
  compact: boolean;
};

const webChains = chainsOf(stellarWeb3Games);

const GENERAL: Spec<GeneralFilters> = {
  games: generalGames,
  genres: allGenres,
  chains: [],
  empty: NO_GENERAL_FILTERS,
  parse: (params) => parseGeneralFilters(params, allGenres),
  serialize: serializeGeneralFilters,
  apply: applyGeneralFilters,
  toggles: (t) => [{ key: "ranked", label: t.explore.ranked }],
  compact: false,
};

const WEB3: Spec<Web3Filters> = {
  games: stellarWeb3Games,
  genres: web3Genres,
  chains: webChains,
  empty: NO_WEB3_FILTERS,
  parse: (params) => parseWeb3Filters(params, web3Genres, webChains),
  serialize: serializeWeb3Filters,
  apply: applyWeb3Filters,
  toggles: (t) => [
    { key: "noWallet", label: t.web3.noWallet },
    { key: "testnetOnly", label: t.web3.testnetOnly },
    { key: "noSpend", label: t.web3.noSpend },
  ],
  compact: true,
};

/**
 * Un catálogo con búsqueda y filtros. "juegos" es el de /explorar; "web3", el
 * de /web3, con sus propios filtros de wallet, red y gasto. Los filtros van
 * arriba, en etiquetas: el ancho es para los juegos.
 *
 * Los filtros se manejan en estado local y se copian a la URL con un respiro,
 * para que un filtro se pueda compartir y el botón de atrás funcione sin
 * reescribir el historial en cada tecla. Si la URL cambia desde afuera (la
 * búsqueda de la barra superior, atrás/adelante), manda la URL.
 */
export function CatalogBrowser({ variant = "juegos" }: { variant?: "juegos" | "web3" }) {
  return variant === "web3" ? <Browser spec={WEB3} /> : <Browser spec={GENERAL} />;
}

function Browser<F extends BaseFilters>({ spec }: { spec: Spec<F> }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const lang = useLang();
  const t = useT();
  const { genres, chains } = spec;
  // Sin los dados de baja (ver src/lib/takedowns/client.ts).
  const games = useVisibleGames(spec.games);

  const fromUrl = useMemo(() => spec.parse(params), [params, spec]);
  const [filters, setFilters] = useState(fromUrl);
  const lastWritten = useRef(spec.serialize(fromUrl));

  useEffect(() => {
    const incoming = spec.serialize(fromUrl);
    if (incoming !== lastWritten.current) {
      lastWritten.current = incoming;
      setFilters(fromUrl);
    }
  }, [fromUrl, spec]);

  useEffect(() => {
    const next = spec.serialize(filters);
    if (next === lastWritten.current) return;
    const timer = setTimeout(() => {
      lastWritten.current = next;
      router.replace(next ? `${pathname}?${next}` : pathname, { scroll: false });
    }, 250);
    return () => clearTimeout(timer);
  }, [filters, pathname, router, spec]);

  const update = (changes: Partial<F>) => setFilters((f) => ({ ...f, ...changes }));
  const results = useMemo(() => spec.apply(games, filters, lang), [spec, games, filters, lang]);
  const filtering = isFiltering(filters as unknown as GeneralFilters | Web3Filters);
  const clear = () => setFilters(spec.empty);
  const toggles = spec.toggles(t);
  const { query, genre, chain } = filters;
  // Una sola cadena no es un filtro: no se muestra.
  const showChains = chains.length > 1;

  return (
    <div>
      <label className="relative block max-w-xl">
        <span className="sr-only">{t.search.placeholder}</span>
        <IconSearch size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          value={query}
          onChange={(e) => update({ query: e.target.value } as Partial<F>)}
          placeholder={t.search.catalogPlaceholder}
          enterKeyHint="search"
          autoComplete="off"
          className="input input-search h-12 pl-11 text-base"
        />
      </label>

      {/* Celular: un carril. Pantallas anchas: las que hagan falta, en renglones. */}
      <div className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 py-1 md:mx-0 md:flex-wrap md:gap-y-2.5 md:overflow-visible md:px-0" role="group" aria-label={t.explore.filters}>
        {toggles.map(({ key, label }) => (
          <button key={key} type="button" className="tag" aria-pressed={Boolean(filters[key])} onClick={() => update({ [key]: !filters[key] } as Partial<F>)}>
            {label}
          </button>
        ))}
        {showChains &&
          chains.map((c) => (
            <button key={c} type="button" className="tag" aria-pressed={chain === c} onClick={() => update({ chain: chain === c ? null : c } as Partial<F>)}>
              {c}
              <Count n={games.filter((g) => g.chain?.name === c).length} />
            </button>
          ))}
        <button type="button" className="tag" aria-pressed={!genre} onClick={() => update({ genre: null } as Partial<F>)}>
          {t.explore.all}
        </button>
        {genres.map((g) => (
          <button key={g} type="button" className="tag" aria-pressed={genre === g} onClick={() => update({ genre: genre === g ? null : g } as Partial<F>)}>
            {genreLabel(g, lang)}
            <Count n={gamesByGenre(g, games).length} />
          </button>
        ))}
      </div>

      <p className="mt-5 flex min-h-9 flex-wrap items-center gap-x-4 text-sm text-muted">
        <span role="status" aria-live="polite" aria-atomic="true">
          {t.explore.count(results.length, games.length)}
        </span>
        {filtering && (
          <button type="button" onClick={clear} className="link min-h-9 cursor-pointer font-semibold">
            {t.explore.clear}
          </button>
        )}
      </p>

      {results.length === 0 ? (
        <div className="panel mt-3 px-6 py-12 text-center">
          <p className="heading text-2xl">{t.explore.emptyTitle}</p>
          <p className="mt-2 text-muted">{t.explore.emptyBody}</p>
        </div>
      ) : (
        <>
          {/* Celular: lista de filas. Pantallas anchas: ventanas. */}
          <div className="mt-1 sm:hidden">
            <GameRows games={results} compact={spec.compact} />
          </div>
          <div className="mt-3 hidden sm:block">
            <GameGrid>
              {results.map((g, i) => (
                <li key={g.id}>
                  <GameCard game={g} priority={i < 4} compact={spec.compact} />
                </li>
              ))}
            </GameGrid>
          </div>
        </>
      )}
    </div>
  );
}

/** Cuántos juegos hay detrás de una etiqueta. */
function Count({ n }: { n: number }) {
  return <span className="score text-xs opacity-75">{n}</span>;
}
