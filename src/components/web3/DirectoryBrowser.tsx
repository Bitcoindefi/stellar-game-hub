"use client";

import { useMemo, useState } from "react";
import { useT } from "@/components/i18n/I18nProvider";
import { normalize } from "@/lib/games/labels";
import { directory, directoryChains } from "@/lib/web3-directory";
import { SOURCES, hostOf } from "@/lib/web3-directory/parse";

const sourceName = Object.fromEntries(SOURCES.map((s) => [s.id, s.name]));
/** Filas que se ven de entrada y que suma cada "Ver más". */
const PAGE = 30;

/**
 * El directorio de juegos de otras cadenas: una lista larga que se filtra por
 * cadena y por nombre. Cada fila es un link al sitio del juego; el hub no
 * aloja ni abre nada de esto adentro.
 */
export function DirectoryBrowser() {
  const t = useT().others;
  const [chain, setChain] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(PAGE);

  const results = useMemo(() => {
    const term = normalize(query);
    return directory.games.filter((g) => (!chain || g.chain === chain) && (!term || normalize(`${g.name} ${g.chain}`).includes(term)));
  }, [chain, query]);

  const pickChain = (next: string | null) => {
    setChain(next);
    setShown(PAGE);
  };

  return (
    <div>
      <label className="relative block max-w-md">
        <span className="sr-only">{t.searchLabel}</span>
        <input
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setShown(PAGE);
          }}
          placeholder={t.searchPlaceholder}
          autoComplete="off"
          maxLength={60}
          className="input h-11 text-base sm:text-sm"
        />
      </label>

      <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0" role="group" aria-label={t.chainFilter}>
        <button type="button" className="tag" aria-pressed={!chain} onClick={() => pickChain(null)}>
          {t.allChains}
        </button>
        {directoryChains.map((c) => (
          <button key={c.chain} type="button" className="tag" aria-pressed={chain === c.chain} onClick={() => pickChain(chain === c.chain ? null : c.chain)}>
            {c.chain}
            <span className="score text-faint">{c.count}</span>
          </button>
        ))}
      </div>

      <p role="status" className="mt-4 text-[0.8125rem] text-muted">
        {t.count(results.length, directory.games.length)}
      </p>

      {results.length === 0 ? (
        <p className="py-8 text-sm text-muted">{t.empty}</p>
      ) : (
        <ul className="mt-2 grid gap-x-10 border-t border-line md:grid-cols-2 2xl:grid-cols-3">
          {results.slice(0, shown).map((g) => (
            <li key={g.url} className="border-b border-line">
              <a href={g.url} target="_blank" rel="noopener noreferrer nofollow" className="flex items-center gap-3 py-3 outline-offset-4">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{g.name}</span>
                  <span className="block truncate text-[0.8125rem] text-faint">{hostOf(g.url)}</span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block text-sm text-muted">{g.chain}</span>
                  <span className="block text-[0.75rem] text-faint">{sourceName[g.source]}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {results.length > shown && (
        <button type="button" onClick={() => setShown((n) => n + PAGE)} className="btn btn-secondary mt-5">
          {t.more(results.length - shown)}
        </button>
      )}
    </div>
  );
}
