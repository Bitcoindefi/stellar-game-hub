"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { allGenres, games, gamesByGenre, searchGames } from "@/lib/games/catalog";
import { parseFilters, serializeFilters, type Filters } from "@/lib/games/filters";
import { playableWithoutWallet } from "@/lib/games/labels";
import { GameCard, GameGrid } from "./GameCard";

/**
 * El catálogo completo con búsqueda y filtros. Los filtros se manejan en
 * estado local y se copian a la URL (`?q=`, `?genero=`, `?sin-wallet=1`) con
 * un respiro, para que un filtro se pueda compartir y el botón de atrás
 * funcione sin reescribir el historial en cada tecla. Si la URL cambia desde
 * afuera (la búsqueda de la barra superior, atrás/adelante), manda la URL.
 */
export function CatalogBrowser() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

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
    const t = setTimeout(() => {
      lastWritten.current = next;
      router.replace(next ? `${pathname}?${next}` : pathname, { scroll: false });
    }, 250);
    return () => clearTimeout(t);
  }, [filters, pathname, router]);

  const { query, genre, noWallet } = filters;
  const update = (changes: Partial<Filters>) => setFilters((f) => ({ ...f, ...changes }));

  const results = useMemo(() => {
    let list = searchGames(query);
    if (genre) list = list.filter((g) => g.genres.includes(genre));
    if (noWallet) list = list.filter(playableWithoutWallet);
    return list;
  }, [query, genre, noWallet]);

  const filtering = Boolean(query.trim() || genre || noWallet);

  return (
    <div>
      <div className="sticky top-[3.75rem] z-20 -mx-4 bg-bg/95 px-4 pb-3 pt-2 backdrop-blur md:top-[4.25rem] md:mx-0 md:px-0">
        <label className="relative block">
          <span className="sr-only">Buscar juegos</span>
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-faint"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            type="search"
            value={query}
            onChange={(e) => update({ query: e.target.value })}
            placeholder="Buscar por nombre, género o autor"
            enterKeyHint="search"
            autoComplete="off"
            className="w-full rounded-xl border border-line bg-surface py-3 pl-11 pr-4 text-base outline-none placeholder:text-faint focus:border-accent"
          />
        </label>

        <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0" role="group" aria-label="Filtros">
          <Chip active={noWallet} onClick={() => update({ noWallet: !noWallet })}>
            Se juega sin wallet
          </Chip>
          <span aria-hidden="true" className="my-1.5 w-px shrink-0 bg-line" />
          <Chip active={!genre} onClick={() => update({ genre: null })}>
            Todos
          </Chip>
          {allGenres.map((g) => (
            <Chip key={g} active={genre === g} onClick={() => update({ genre: genre === g ? null : g })}>
              {g} <span className="text-[0.75rem] opacity-60">{gamesByGenre(g).length}</span>
            </Chip>
          ))}
        </div>
      </div>

      <p className="mt-4 text-sm text-muted" aria-live="polite">
        {results.length === games.length
          ? `${games.length} juegos`
          : `${results.length} de ${games.length} juegos`}
      </p>

      {results.length === 0 ? (
        <div className="mt-6 rounded-(--radius-panel) border border-dashed border-line p-8 text-center">
          <p className="heading text-xl">Ningún juego coincide</p>
          <p className="mt-1 text-sm text-muted">Probá con otro nombre o sacá algún filtro.</p>
          {filtering && (
            <button
              type="button"
              onClick={() => setFilters({ query: "", genre: null, noWallet: false })}
              className="mt-4 rounded-lg bg-surface-2 px-5 py-2.5 text-sm font-semibold hover:bg-surface-3"
            >
              Quitar filtros
            </button>
          )}
        </div>
      ) : (
        <div className="mt-4">
          <GameGrid>
            {results.map((g, i) => (
              <li key={g.id}>
                <GameCard game={g} priority={i < 4} />
              </li>
            ))}
          </GameGrid>
        </div>
      )}
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex shrink-0 items-baseline gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
        active ? "bg-text text-bg" : "bg-surface-2 text-muted hover:bg-surface-3 hover:text-text"
      }`}
    >
      {children}
    </button>
  );
}
