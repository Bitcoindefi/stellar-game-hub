"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { CoverArt } from "@/components/games/CoverArt";
import { useLang, useLocalePath, useT } from "@/components/i18n/I18nProvider";
import { Link } from "@/components/i18n/Link";
import { searchGames } from "@/lib/games/catalog";
import { genreLabel } from "@/lib/games/i18n";

const MAX_RESULTS = 6;

/**
 * Búsqueda rápida de la barra superior (pantallas medianas en adelante; en
 * celular la búsqueda vive en la pestaña Explorar). Es un combobox: flechas
 * para moverse, Enter para abrir, Escape para cerrar y "/" para enfocarla
 * desde cualquier parte.
 */
export function HeaderSearch() {
  const router = useRouter();
  const lang = useLang();
  const t = useT();
  const to = useLocalePath();
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(-1);

  const term = q.trim();
  const results = useMemo(() => (term ? searchGames(term, undefined, lang).slice(0, MAX_RESULTS) : []), [term, lang]);
  const showList = open && term.length > 0;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      e.preventDefault();
      inputRef.current?.focus();
    };
    const onPointer = (e: PointerEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointer);
    };
  }, []);

  const reset = () => {
    setQ("");
    setOpen(false);
    setCursor(-1);
  };

  const submit = () => {
    if (!term) return;
    const picked = results[cursor];
    router.push(to(picked ? `/games/${picked.id}` : `/explorar?q=${encodeURIComponent(term)}`));
    reset();
    inputRef.current?.blur();
  };

  return (
    <div ref={boxRef} className="relative hidden w-60 md:block lg:w-72">
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-faint"
        width="15"
        height="15"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      >
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </svg>
      <input
        ref={inputRef}
        type="search"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-activedescendant={cursor >= 0 ? `${listId}-${cursor}` : undefined}
        aria-autocomplete="list"
        aria-label={t.search.placeholder}
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
          setCursor(-1);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setOpen(true);
            setCursor((c) => (results.length ? (c + 1) % results.length : -1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setCursor((c) => (results.length ? (c <= 0 ? results.length - 1 : c - 1) : -1));
          } else if (e.key === "Enter") {
            submit();
          } else if (e.key === "Escape") {
            if (showList) setOpen(false);
            else inputRef.current?.blur();
          }
        }}
        placeholder={t.search.placeholder}
        autoComplete="off"
        className="input input-search"
      />

      {showList && (
        <div
          id={listId}
          role="listbox"
          aria-label={t.search.results}
          className="absolute left-0 top-full mt-2 w-80 overflow-hidden rounded-(--radius-panel) bg-surface-2 p-1.5 shadow-2xl shadow-black/70"
        >
          {results.length === 0 ? (
            <p className="px-3 py-2.5 text-[0.8125rem] text-muted">{t.search.none}</p>
          ) : (
            <>
              {results.map((g, i) => (
                <Link
                  key={g.id}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === cursor}
                  href={`/games/${g.id}`}
                  onClick={reset}
                  onMouseEnter={() => setCursor(i)}
                  className={`flex items-center gap-3 rounded-(--radius-control) p-2 ${i === cursor ? "bg-surface-3" : ""}`}
                >
                  <span className="aspect-[3/4] w-8 shrink-0 overflow-hidden rounded-[3px] bg-surface-3">
                    <CoverArt game={g} shape="tall" alt="" />
                  </span>
                  <span className="min-w-0">
                    <span className="heading block truncate text-[0.8125rem]">{g.title}</span>
                    <span className="block truncate text-xs text-muted">
                      {g.genres.slice(0, 2).map((genre) => genreLabel(genre, lang)).join(", ")}
                    </span>
                  </span>
                </Link>
              ))}
              <Link
                href={`/explorar?q=${encodeURIComponent(term)}`}
                onClick={reset}
                className="mt-1 block rounded-(--radius-control) px-3 py-2.5 text-[0.8125rem] font-medium text-muted hover:bg-surface-3 hover:text-text"
              >
                {t.search.all}
              </Link>
            </>
          )}
        </div>
      )}
    </div>
  );
}
