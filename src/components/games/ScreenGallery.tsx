"use client";

import { useEffect, useRef, useState } from "react";
import { useT } from "@/components/i18n/I18nProvider";

/**
 * Galería de capturas de un juego: un carril con snap que se pasa con el dedo,
 * con miniaturas (o las flechas del teclado) en pantallas grandes. Tocar una
 * captura la abre a pantalla completa.
 */
export function ScreenGallery({ title, images }: { title: string; images: string[] }) {
  const t = useT().game;
  const railRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(0);
  const [zoomed, setZoomed] = useState<number | null>(null);

  // El índice activo sale de lo que está a la vista, sea por scroll o por clic.
  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setIndex(Number((entry.target as HTMLElement).dataset.index));
        }
      },
      { root: rail, threshold: 0.6 },
    );
    rail.querySelectorAll("[data-index]").forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [images.length]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (zoomed !== null && !dialog.open) dialog.showModal();
    if (zoomed === null && dialog.open) dialog.close();
  }, [zoomed]);

  const show = (i: number) => {
    const rail = railRef.current;
    const slide = rail?.querySelector<HTMLElement>(`[data-index="${i}"]`);
    if (rail && slide) rail.scrollTo({ left: slide.offsetLeft - rail.offsetLeft, behavior: "smooth" });
  };

  if (images.length === 0) return null;
  const many = images.length > 1;

  return (
    <div>
      <div
        ref={railRef}
        tabIndex={many ? 0 : undefined}
        role={many ? "group" : undefined}
        aria-label={many ? t.gallery(title) : undefined}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") show(Math.min(index + 1, images.length - 1));
          if (e.key === "ArrowLeft") show(Math.max(index - 1, 0));
        }}
        className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 sm:mx-0 sm:px-0"
      >
        {images.map((src, i) => (
          <button
            key={src}
            type="button"
            data-index={i}
            onClick={() => setZoomed(i)}
            aria-label={t.zoom(i + 1, images.length)}
            className={`relative aspect-video shrink-0 cursor-zoom-in snap-center overflow-hidden rounded-(--radius-screen) bg-surface-2 ${
              many ? "w-[88%] sm:w-full" : "w-full"
            }`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- capturas ya dimensionadas */}
            <img
              src={src}
              alt={t.shot(title, i + 1)}
              loading={i === 0 ? "eager" : "lazy"}
              fetchPriority={i === 0 ? "high" : "auto"}
              decoding="async"
              className={`h-full w-full ${src.includes("/tall.") ? "object-contain" : "object-cover"}`}
            />
          </button>
        ))}
      </div>

      {many && (
        <ul className="no-scrollbar mt-3 flex gap-2 overflow-x-auto p-0.5">
          {images.map((src, i) => (
            <li key={src} className="w-24 shrink-0 sm:w-32">
              <button
                type="button"
                onClick={() => show(i)}
                aria-label={t.view(i + 1)}
                aria-current={i === index}
                className={`block aspect-video w-full overflow-hidden rounded-[4px] transition-opacity ${
                  i === index ? "opacity-100 outline outline-2 outline-white" : "opacity-50 hover:opacity-100"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- miniatura de la misma captura */}
                <img src={src} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover object-top" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <dialog
        ref={dialogRef}
        onClose={() => setZoomed(null)}
        onClick={() => setZoomed(null)}
        aria-label={t.gallery(title)}
        className="m-auto max-h-[92dvh] max-w-[96vw] overflow-hidden rounded-(--radius-screen) bg-transparent p-0"
      >
        {zoomed !== null && (
          // eslint-disable-next-line @next/next/no-img-element -- la misma captura, a tamaño real
          <img src={images[zoomed]} alt={t.shot(title, zoomed + 1)} className="max-h-[92dvh] w-auto max-w-full" />
        )}
      </dialog>
    </div>
  );
}
