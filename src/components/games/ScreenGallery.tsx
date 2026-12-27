"use client";

import { useEffect, useRef, useState } from "react";
import { useT } from "@/components/i18n/I18nProvider";
import { IconBack } from "@/components/shell/icons";

/**
 * Las capturas de un juego, en ventanas. En el celular es un carril; en
 * pantallas anchas, una grilla. Tocar una la abre grande, y ahí se pasa con las
 * flechas (las del teclado también).
 */
export function ScreenGallery({ title, images }: { title: string; images: string[] }) {
  const dict = useT();
  const t = dict.game;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [zoomed, setZoomed] = useState<number | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (zoomed !== null && !dialog.open) dialog.showModal();
    if (zoomed === null && dialog.open) dialog.close();
  }, [zoomed]);

  if (images.length === 0) return null;
  const many = images.length > 1;
  const go = (step: number) => setZoomed((i) => (i === null ? i : (i + step + images.length) % images.length));

  return (
    <>
      <ul className={`no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 md:mx-0 md:grid md:gap-4 md:overflow-visible md:px-0 ${images.length === 1 ? "md:grid-cols-1" : "md:grid-cols-2"}`}>
        {images.map((src, i) => (
          <li key={src} className={`shrink-0 snap-start ${many ? "w-[82vw] md:w-auto" : "w-full"}`}>
            <button type="button" onClick={() => setZoomed(i)} aria-label={t.zoom(i + 1, images.length)} className="ventana block aspect-video w-full cursor-zoom-in">
              {/* eslint-disable-next-line @next/next/no-img-element -- capturas ya dimensionadas */}
              <img src={src} alt={t.shot(title, i + 1)} loading="lazy" decoding="async" className={`h-full w-full bg-[#0f0f0f] ${src.includes("/tall.") ? "object-contain" : "object-cover"}`} />
            </button>
          </li>
        ))}
      </ul>

      <dialog
        ref={dialogRef}
        onClose={() => setZoomed(null)}
        onClick={(e) => e.target === dialogRef.current && setZoomed(null)}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") go(1);
          if (e.key === "ArrowLeft") go(-1);
        }}
        aria-label={t.gallery(title)}
        className="m-auto max-h-none max-w-none overflow-visible bg-transparent p-0 text-[#f6f7f8]"
      >
        {zoomed !== null && (
          <div className="flex flex-col items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- la misma captura, a tamaño real */}
            <img src={images[zoomed]} alt={t.shot(title, zoomed + 1)} className="max-h-[calc(100dvh-6rem)] w-auto max-w-[96vw] rounded-(--radius-screen)" />
            <div className="flex items-center gap-2">
              {many && (
                <button type="button" onClick={() => go(-1)} aria-label={dict.common.prev} className="btn btn-primary btn-icon">
                  <IconBack />
                </button>
              )}
              <button type="button" onClick={() => setZoomed(null)} className="btn btn-primary">
                {dict.common.close}
              </button>
              {many && (
                <button type="button" onClick={() => go(1)} aria-label={dict.common.next} className="btn btn-primary btn-icon [&_svg]:rotate-180">
                  <IconBack />
                </button>
              )}
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
