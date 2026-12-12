"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useLang, useT } from "@/components/i18n/I18nProvider";
import { allGenres, games, gamesByGenre, searchGames } from "@/lib/games/catalog";
import { inEcosystem, NO_FILTERS, parseFilters, serializeFilters, type Filters } from "@/lib/games/filters";
import { genreLabel } from "@/lib/games/i18n";
import { playableWithoutWallet } from "@/lib/games/labels";
import { GameCard, GameGrid, GameRows } from "./GameCard";

/**
 * El catálogo completo con búsqueda y filtros. En escritorio los filtros van
 * en una columna a la derecha de la grilla; en celular, en un carril de
 * etiquetas arriba.
 *
 * Los filtros se manejan en estado local y se copian a la URL (`?q=`,
 * `?genero=`, `?sin-wallet=1`, `?ecosistema=`) con un respiro, para que un filtro se pueda
 * compartir y el botón de atrás funcione sin reescribir el historial en cada
 * tecla. Si la URL cambia desde afuera (la búsqueda de la barra superior,
 * atrás/adelante), manda la URL.
 */
export function CatalogBrowser() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const lang = useLang();
  const t = useT();

  const fromUrl = useMemo(() => parseFilters(params), [params]);
  const [filters, setFilters] = useState(fromUrl);
  const lastWritten = useRef(serializeFilters(fromUrl));

  useEffect(() => {
    const incoming = serializeFilters(fromUrl);
    if (incoming !== lastWritten.current) {
      lastWritten.current = incoming;
      setFilters(fromUrl);
    }
  }, [fromUrl]);

  useEffect(() => {
    const next = serializeFilters(filters);
    if (next === lastWritten.current) return;
    const timer = setTimeout(() => {
      lastWritten.current = next;
      router.replace(next ? `${pathname}?${next}` : pathname, { scroll: false });
    }, 250);
    return () => clearTimeout(timer);
  }, [filters, pathname, router]);

  const { query, genre, noWallet, ecosystem } = filters;
  const update = (changes: Partial<Filters>) => setFilters((f) => ({ ...f, ...changes }));

  const results = useMemo(() => {
    let list = searchGames(query, games, lang);
    if (genre) list = list.filter((g) => g.genres.includes(genre));
    if (noWallet) list = list.filter(playableWithoutWallet);
    if (ecosystem) list = list.filter((g) => inEcosystem(g, ecosystem));
    return list;
  }, [query, genre, noWallet, ecosystem, lang]);

  const filtering = Boolean(query.trim() || genre || noWallet || ecosystem);
  const clear = () => setFilters(NO_FILTERS);
  const ecosystems = [
    { value: "stellar", label: t.explore.ecosystemStellar },
    { value: "otros", label: t.explore.ecosystemOthers },
  ] as const;

  return (
    <div className="grid gap-x-8 lg:grid-cols-[minmax(0,1fr)_15rem]">
      <div className="min-w-0">
        <label className="relative block">
          <span className="sr-only">{t.search.placeholder}</span>
          <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-faint" />
          <input
            type="search"
            value={query}
            onChange={(e) => update({ query: e.target.value })}
            placeholder={t.search.catalogPlaceholder}
            enterKeyHint="search"
            autoComplete="off"
            className="input input-search h-11 text-base sm:text-sm"
          />
        </label>

        {/* Celular y tablet: filtros en un carril. */}
        <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 lg:hidden" role="group" aria-label={t.explore.filters}>
          <button type="button" className="tag" aria-pressed={noWallet} onClick={() => update({ noWallet: !noWallet })}>
            {t.explore.noWallet}
          </button>
          {ecosystems.map((e) => (
            <button
              key={e.value}
              type="button"
              className="tag"
              aria-pressed={ecosystem === e.value}
              onClick={() => update({ ecosystem: ecosystem === e.value ? null : e.value })}
            >
              {e.label}
            </button>
          ))}
          <button type="button" className="tag" aria-pressed={!genre} onClick={() => update({ genre: null })}>
            {t.explore.all}
          </button>
          {allGenres.map((g) => (
            <button key={g} type="button" className="tag" aria-pressed={genre === g} onClick={() => update({ genre: genre === g ? null : g })}>
              {genreLabel(g, lang)}
            </button>
          ))}
        </div>

        <p className="mt-5 text-sm text-muted" aria-live="polite">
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
              <GameRows games={results} />
            </div>
            <div className="mt-4 hidden sm:block">
              <GameGrid dense>
                {results.map((g, i) => (
                  <li key={g.id}>
                    <GameCard game={g} priority={i < 5} />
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
            <li>
              <FilterRow active={noWallet} onClick={() => update({ noWallet: !noWallet })}>
                {t.explore.noWallet}
              </FilterRow>
            </li>
          </ul>
          <p className="border-t border-line px-3 pb-1 pt-4 text-[0.8125rem] text-faint">{t.explore.ecosystem}</p>
          <ul className="pb-2">
            {ecosystems.map((e) => (
              <li key={e.value}>
                <FilterRow
                  active={ecosystem === e.value}
                  count={games.filter((g) => inEcosystem(g, e.value)).length}
                  onClick={() => update({ ecosystem: ecosystem === e.value ? null : e.value })}
                >
                  {e.label}
                </FilterRow>
              </li>
            ))}
          </ul>
          <p className="border-t border-line px-3 pb-1 pt-4 text-[0.8125rem] text-faint">{t.explore.genre}</p>
          <ul className="pb-2">
            {allGenres.map((g) => (
              <li key={g}>
                <FilterRow active={genre === g} count={gamesByGenre(g).length} onClick={() => update({ genre: genre === g ? null : g })}>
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
