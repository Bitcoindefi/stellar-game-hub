"use client";

import { useEffect, useState } from "react";
import { useLang, useT } from "@/components/i18n/I18nProvider";
import { MODEL_KINDS, type Model, type ModelKind, type ModelResults } from "@/lib/models/polyfork";

type Failure = "busy" | "generic";
type Fetched = { ok: true; data: ModelResults } | { ok: false; error: Failure };
type Loaded = { key: string; ok: true; data: ModelResults; models: Model[] } | { key: string; ok: false; error: Failure };

async function fetchModels(
  params: { q: string; kind: ModelKind | null; lang: string; page: number },
  signal?: AbortSignal,
): Promise<Fetched> {
  const search = new URLSearchParams({ lang: params.lang, page: String(params.page) });
  if (params.q) search.set("q", params.q);
  if (params.kind) search.set("kind", params.kind);
  try {
    const res = await fetch(`/api/models?${search}`, { signal });
    if (res.status === 503) return { ok: false, error: "busy" };
    if (!res.ok) return { ok: false, error: "generic" };
    return { ok: true, data: (await res.json()) as ModelResults };
  } catch {
    return { ok: false, error: "generic" };
  }
}

/**
 * Buscador de modelos 3D gratis de Polyfork. Cada tecla espera un respiro
 * antes de buscar; si llega otra, la búsqueda anterior se cancela. Las
 * miniaturas y los GLB se cargan desde polyfork.dev, nunca desde el hub.
 */
export function ModelSearch() {
  const lang = useLang();
  const t = useT();
  const m = t.models;

  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<ModelKind | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [more, setMore] = useState<"idle" | "loading" | "error">("idle");

  const term = query.trim();
  const key = `${lang}|${kind ?? ""}|${term}|${attempt}`;
  const loading = loaded?.key !== key;

  useEffect(() => {
    const ctrl = new AbortController();
    const timer = setTimeout(
      async () => {
        const res = await fetchModels({ q: term, kind, lang, page: 1 }, ctrl.signal);
        if (ctrl.signal.aborted) return;
        setLoaded(res.ok ? { key, ok: true, data: res.data, models: res.data.models } : { key, ok: false, error: res.error });
        setMore("idle");
      },
      term ? 350 : 0,
    );
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [key, term, kind, lang]);

  const loadMore = async () => {
    if (!loaded?.ok || more === "loading") return;
    const from = loaded;
    setMore("loading");
    const res = await fetchModels({ q: term, kind, lang, page: from.data.page + 1 });
    if (!res.ok) {
      setMore("error");
      return;
    }
    setLoaded((prev) => {
      if (!prev?.ok || prev.key !== from.key) return prev;
      const seen = new Set(prev.models.map((x) => x.id));
      return { ...prev, data: res.data, models: [...prev.models, ...res.data.models.filter((x) => !seen.has(x.id))] };
    });
    setMore("idle");
  };

  // Mientras llega una búsqueda nueva se siguen viendo los resultados anteriores, atenuados.
  const shown = loaded?.ok ? loaded : null;
  const failed = !loading && loaded && !loaded.ok ? loaded.error : null;
  const kindLabel = (k: string) => (m.kinds as Record<string, string>)[k] ?? m.kindOther;

  let status: string = m.loading;
  if (shown) {
    const asked = shown.data.query;
    status = asked ? m.countFor(shown.data.total, asked) : m.count(shown.data.total);
  }

  return (
    <div className="min-w-0">
      <label className="relative block">
        <span className="sr-only">{m.searchLabel}</span>
        <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-faint" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={m.placeholder}
          enterKeyHint="search"
          autoComplete="off"
          maxLength={60}
          className="input input-search h-11 text-base sm:text-sm"
        />
      </label>
      <p className="mt-2 text-[0.8125rem] text-faint">{m.hint}</p>

      <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0" role="group" aria-label={m.kindLabel}>
        <button type="button" className="tag" aria-pressed={!kind} onClick={() => setKind(null)}>
          {m.allKinds}
        </button>
        {MODEL_KINDS.map((k) => (
          <button key={k} type="button" className="tag" aria-pressed={kind === k} onClick={() => setKind(kind === k ? null : k)}>
            {kindLabel(k)}
          </button>
        ))}
      </div>

      {!term && (
        <p className="mt-1.5 flex flex-wrap items-center text-[0.9375rem] text-muted">
          <span className="mr-1.5 text-faint">{m.tryLabel}:</span>
          {m.suggestions.map((s) => (
            <button key={s} type="button" className="inline-flex min-h-11 min-w-11 items-center justify-center px-1.5" onClick={() => setQuery(s)}>
              <span className="link">{s}</span>
            </button>
          ))}
        </p>
      )}

      <p className="mt-5 text-sm text-muted" aria-live="polite">
        {failed ? "" : status}
      </p>

      {failed ? (
        <div className="panel mt-4 px-6 py-12 text-center">
          <p className="heading text-lg">{failed === "busy" ? m.errorBusy : m.errorGeneric}</p>
          <button type="button" onClick={() => setAttempt((n) => n + 1)} className="btn btn-secondary mt-5">
            {t.common.retry}
          </button>
        </div>
      ) : !shown ? (
        <ul className="mt-4 grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6" aria-hidden="true">
          {Array.from({ length: 12 }, (_, i) => (
            <li key={i}>
              <div className="aspect-square animate-pulse rounded-(--radius-screen) bg-surface-2" />
              <div className="mt-2 h-4 w-3/4 rounded bg-surface-2" />
            </li>
          ))}
        </ul>
      ) : shown.models.length === 0 ? (
        <div className="panel mt-4 px-6 py-12 text-center">
          <p className="heading text-lg">{m.emptyTitle}</p>
          <p className="mt-1.5 text-muted">{m.emptyBody}</p>
        </div>
      ) : (
        <>
          <ul
            className={`mt-4 grid grid-cols-2 gap-x-3 gap-y-6 transition-opacity sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6 ${loading ? "opacity-50" : ""}`}
            aria-busy={loading}
          >
            {shown.models.map((model) => (
              <li key={model.id} className="flex min-w-0 flex-col">
                <a
                  href={model.page}
                  target="_blank"
                  rel="noopener"
                  aria-label={m.viewLabel(model.title)}
                  className="group block overflow-hidden rounded-(--radius-screen) bg-surface-2"
                >
                  {model.thumbnail ? (
                    // <img> y no next/image: la miniatura se carga desde Polyfork, sin pasar por el hub.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={model.thumbnail}
                      alt=""
                      width={512}
                      height={512}
                      loading="lazy"
                      decoding="async"
                      className="aspect-square w-full object-contain transition-transform duration-200 group-hover:scale-[1.04]"
                    />
                  ) : (
                    <div className="aspect-square" />
                  )}
                </a>
                <h2 className="mt-2 truncate text-sm font-medium" title={model.title}>
                  <a href={model.page} target="_blank" rel="noopener" className="hover:underline">
                    {model.title}
                  </a>
                </h2>
                <p className="truncate text-xs text-muted">
                  {m.from} · {kindLabel(model.kind)}
                  {model.rigged ? ` · ${m.rigged}` : ""}
                </p>
                <p className="truncate text-xs text-faint">
                  {[model.triangles ? m.triangles(model.triangles) : null, model.size ? m.height(model.size.y) : null]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <a href={model.glb} className="btn btn-sm btn-secondary mt-2.5" aria-label={m.downloadLabel(model.title)}>
                  <DownloadIcon />
                  {m.download}
                </a>
              </li>
            ))}
          </ul>
          {shown.data.hasMore && !loading && (
            <div className="mt-8 flex flex-col items-center gap-2">
              <button type="button" onClick={loadMore} disabled={more === "loading"} className="btn btn-secondary">
                {more === "loading" ? m.loading : m.more}
              </button>
              {more === "error" && <p className="text-sm text-muted">{m.errorGeneric}</p>}
            </div>
          )}
        </>
      )}
    </div>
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

function DownloadIcon() {
  return (
    <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 4v11" />
      <path d="m7 10 5 5 5-5" />
      <path d="M5 20h14" />
    </svg>
  );
}
