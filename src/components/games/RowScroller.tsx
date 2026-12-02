"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useT } from "@/components/i18n/I18nProvider";
import { Link } from "@/components/i18n/Link";

/**
 * Sección con un carril horizontal. Arriba, el título (link a la lista
 * completa si hay `href`) y las dos flechas; el carril se desliza con el dedo
 * en celular y con las flechas en escritorio. Una flecha se apaga cuando no
 * queda nada para ese lado.
 */
export function RowScroller({
  title,
  subtitle,
  href,
  hrefLabel,
  children,
}: {
  title: string;
  subtitle?: string;
  href?: string;
  /** Texto de un link suelto a la derecha, en vez de hacer link el título. */
  hrefLabel?: string;
  children: React.ReactNode;
}) {
  const t = useT();
  const ref = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setEdges({
      start: el.scrollLeft <= 4,
      end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4,
    });
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [measure]);

  const page = (dir: 1 | -1) => {
    const el = ref.current;
    el?.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: "smooth" });
  };

  const scrollable = !(edges.start && edges.end);

  return (
    <section className="mt-10">
      <div className="mb-4 flex items-end justify-between gap-4">
        <div className="min-w-0">
          <h2 className="heading text-lg">
            {href && !hrefLabel ? (
              <Link href={href} className="group inline-flex items-center gap-1 hover:text-white">
                {title}
                <svg
                  aria-hidden="true"
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="translate-y-px text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-text"
                >
                  <path d="M9 5l7 7-7 7" />
                </svg>
              </Link>
            ) : (
              title
            )}
          </h2>
          {subtitle && <p className="mt-1 text-[0.8125rem] text-muted">{subtitle}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {href && hrefLabel && (
            <Link href={href} className="btn btn-outline btn-sm">
              {hrefLabel}
            </Link>
          )}
          {scrollable && (
            <div className="hidden gap-2 md:flex">
              {(["prev", "next"] as const).map((side) => (
                <button
                  key={side}
                  type="button"
                  onClick={() => page(side === "prev" ? -1 : 1)}
                  disabled={side === "prev" ? edges.start : edges.end}
                  aria-label={side === "prev" ? t.common.prev : t.common.next}
                  className="btn btn-secondary btn-sm btn-icon rounded-full"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d={side === "prev" ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} />
                  </svg>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      <ul
        ref={ref}
        onScroll={measure}
        aria-label={title}
        className="no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 md:mx-0 md:scroll-px-0 md:px-0"
      >
        {children}
      </ul>
    </section>
  );
}
