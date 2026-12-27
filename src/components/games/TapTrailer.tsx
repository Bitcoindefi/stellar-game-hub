"use client";

import { useEffect, useRef, useState } from "react";
import { useLang, useT } from "@/components/i18n/I18nProvider";
import type { TrailerFiles } from "@/lib/games/trailers";

/** Frena el que se está viendo: en una página hay uno solo a la vez. */
let stopCurrent: (() => void) | null = null;

/**
 * El tráiler de una tarjeta donde no hay mouse que pasarle por encima: un botón
 * en la esquina lo muestra ahí mismo, sin salir de la tienda. Va afuera del
 * link de la tarjeta, sobre su ventana. Como lo pide la persona, anda también
 * con movimiento reducido; se corta al irse de la pantalla.
 */
export function TapTrailer({ trailer, title }: { trailer: TrailerFiles; title: string }) {
  const t = useT().ux.trailer;
  const lang = useLang();
  const video = useRef<HTMLVideoElement>(null);
  const [on, setOn] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!on || !video.current) return;
    const stop = () => setOn(false);
    stopCurrent?.();
    stopCurrent = stop;
    const observer = new IntersectionObserver(([entry]) => !entry.isIntersecting && stop());
    observer.observe(video.current);
    return () => {
      observer.disconnect();
      if (stopCurrent === stop) stopCurrent = null;
    };
  }, [on]);

  if (failed) return null;
  return (
    <span className="hidden [@media(hover:none)]:contents">
      {on && (
        <video ref={video} autoPlay muted loop playsInline disablePictureInPicture aria-label={trailer.alt[lang]} className="absolute inset-0 h-full w-full object-cover">
          {trailer.webm && <source src={trailer.webm} type="video/webm" onError={trailer.mp4 ? undefined : () => setFailed(true)} />}
          {trailer.mp4 && <source src={trailer.mp4} type="video/mp4" onError={() => setFailed(true)} />}
        </video>
      )}
      <button type="button" onClick={() => setOn(!on)} aria-label={on ? t.stopOf(title) : t.watchOf(title)} className="group pointer-events-auto absolute bottom-0 left-0 flex min-h-11 items-end pb-2 pl-2 pr-3 pt-1">
        <span className="heading rounded-full bg-on px-3 pb-1.5 pt-2 text-[0.8125rem] leading-none text-on-ink">{on ? t.stop : t.watch}</span>
      </button>
    </span>
  );
}
