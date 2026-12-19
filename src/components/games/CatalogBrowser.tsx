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
 * de /web3, con sus propios filtros de wallet, red y gasto. En escritorio los
 * filtros van en una columna a la derecha de la grilla; en celular, en un
 * carril de etiquetas arriba.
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
    <div className="grid gap-x-8 lg:grid-cols-[minmax(0,1fr)_15rem]">
      <div className="min-w-0">
        <label className="relative block">
          <span className="sr-only">{t.search.placeholder}</span>
          <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-faint" />
          <input
            type="search"
            value={query}
            onChange={(e) => update({ query: e.target.value } as Partial<F>)}
            placeholder={t.search.catalogPlaceholder}
            enterKeyHint="search"
            autoComplete="off"
            className="input input-search h-11 text-base sm:text-sm"
          />
        </label>

        {/* Celular y tablet: filtros en un carril. */}
        <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 lg:hidden" role="group" aria-label={t.explore.filters}>
          {toggles.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              className="tag"
              aria-pressed={Boolean(filters[key])}
              onClick={() => update({ [key]: !filters[key] } as Partial<F>)}
            >
              {label}
            </button>
          ))}
          {showChains &&
            chains.map((c) => (
              <button key={c} type="button" className="tag" aria-pressed={chain === c} onClick={() => update({ chain: chain === c ? null : c } as Partial<F>)}>
                {c}
              </button>
            ))}
          <button type="button" className="tag" aria-pressed={!genre} onClick={() => update({ genre: null } as Partial<F>)}>
            {t.explore.all}
          </button>
          {genres.map((g) => (
            <button key={g} type="button" className="tag" aria-pressed={genre === g} onClick={() => update({ genre: genre === g ? null : g } as Partial<F>)}>
              {genreLabel(g, lang)}
            </button>
          ))}
        </div>

        <p className="mt-5 text-sm text-muted" role="status" aria-live="polite" aria-atomic="true">
          {t.explore.count(results.length, games.length)}
        </p>

        {results.length === 0 ? (
          <div className="panel mt-4 px-6 py-12 text-center">
            <p className="heading text-lg">{t.explore.emptyTitle}</p>
            <p className="mt-1.5 text-muted">{t.explore.emptyBody}</p>
            {filtering && (
              <button type="button" onClick={clear} className="btn btn-secondary mt-5">
                {t.explore.clear}
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Celular: lista de filas. Pantallas anchas: grilla de cards. */}
            <div className="mt-1 sm:hidden">
              <GameRows games={results} compact={spec.compact} />
            </div>
            <div className="mt-4 hidden sm:block">
              <GameGrid dense>
                {results.map((g, i) => (
                  <li key={g.id}>
                    <GameCard game={g} priority={i < 5} compact={spec.compact} />
                  </li>
                ))}
              </GameGrid>
            </div>
          </>
        )}
      </div>

      {/* Escritorio: filtros en columna, como el "browse" de una tienda. */}
      <aside className="hidden lg:block" aria-label={t.explore.filters}>
        <div className="sticky top-24">
          <div className="flex h-11 items-center justify-between">
            <h2 className="heading text-base">{t.explore.filters}</h2>
            {filtering && (
              <button type="button" onClick={clear} className="link text-sm">
                {t.explore.clear}
              </button>
            )}
          </div>
          <ul className="border-t border-line py-2">
            {toggles.map(({ key, label }) => (
              <li key={key}>
                <FilterRow active={Boolean(filters[key])} onClick={() => update({ [key]: !filters[key] } as Partial<F>)}>
                  {label}
                </FilterRow>
              </li>
            ))}
          </ul>
          {showChains && (
            <>
              <p className="border-t border-line px-3 pb-1 pt-4 text-[0.8125rem] text-faint">{t.web3.chain}</p>
              <ul className="pb-2">
                {chains.map((c) => (
                  <li key={c}>
                    <FilterRow
                      active={chain === c}
                      count={games.filter((g) => g.chain?.name === c).length}
                      onClick={() => update({ chain: chain === c ? null : c } as Partial<F>)}
                    >
                      {c}
                    </FilterRow>
                  </li>
                ))}
              </ul>
            </>
          )}
          <p className="border-t border-line px-3 pb-1 pt-4 text-[0.8125rem] text-faint">{t.explore.genre}</p>
          <ul className="pb-2">
            {genres.map((g) => (
              <li key={g}>
                <FilterRow active={genre === g} count={gamesByGenre(g, games).length} onClick={() => update({ genre: genre === g ? null : g } as Partial<F>)}>
                  {genreLabel(g, lang)}
                </FilterRow>
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  );
}

function FilterRow({
  active,
  count,
  onClick,
  children,
}: {
  active: boolean;
  count?: number;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex h-10 w-full items-center gap-2 rounded-(--radius-control) px-3 text-left text-sm ${
        active ? "bg-surface-2 text-text" : "text-muted hover:text-text"
      }`}
    >
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {active ? (
        <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      ) : (
        count !== undefined && <span className="score text-xs text-faint">{count}</span>
      )}
    </button>
  );
}

function SearchIcon({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" className={className} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}
