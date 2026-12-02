"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Carril horizontal con snap. En celular se desliza con el dedo; con mouse
 * aparecen dos flechas, que sólo se muestran si hay más para ese lado.
 */
export function RowScroller({ children, label }: { children: React.ReactNode; label: string }) {
  const ref = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });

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

  return (
    <div className="group/row relative">
      <ul
        ref={ref}
        onScroll={measure}
        aria-label={label}
        className="no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 pb-1 md:mx-0 md:scroll-px-0 md:px-0"
      >
        {children}
      </ul>
      {(["prev", "next"] as const).map((side) => {
        const hidden = side === "prev" ? edges.start : edges.end;
        return (
          <button
            key={side}
            type="button"
            onClick={() => page(side === "prev" ? -1 : 1)}
            aria-label={side === "prev" ? "Ver anteriores" : "Ver siguientes"}
            hidden={hidden}
            className={`absolute top-[calc(50%-2.25rem)] hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-text text-bg shadow-xl transition-opacity hover:bg-accent pointer-fine:md:grid md:opacity-0 md:group-hover/row:opacity-100 md:focus-visible:opacity-100 ${
              side === "prev" ? "-left-4" : "-right-4"
            } ${hidden ? "!hidden" : ""}`}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={side === "prev" ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} />
            </svg>
          </button>
        );
      })}
    </div>
  );
}
