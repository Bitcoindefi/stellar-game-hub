"use client";

import { useRef, useState } from "react";
import { useLang, useT } from "@/components/i18n/I18nProvider";
import type { TrailerFiles } from "@/lib/games/trailers";

/**
 * El tráiler largo, con sonido. Suena sólo porque alguien tocó el botón: recién
 * ahí se baja, en un cuadro aparte y con los controles del navegador. `onOpen`
 * avisa para que el corto de atrás descanse mientras tanto.
 */
export function SoundTrailer({ sound, title, onOpen, className = "" }: { sound: NonNullable<TrailerFiles["sound"]>; title: string; onOpen?: (open: boolean) => void; className?: string }) {
  const dict = useT();
  const lang = useLang();
  const t = dict.ux.trailer;
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const seconds = Math.round(sound.seconds);
  const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

  const show = () => {
    dialog.current?.showModal();
    setOpen(true);
    onOpen?.(true);
  };
  const hide = () => {
    setOpen(false);
    onOpen?.(false);
  };

  return (
    <>
      <button type="button" onClick={show} className={`btn btn-secondary ${className}`}>
        <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4.5 w-4.5 fill-none stroke-current" strokeWidth={2.4} strokeLinecap="round">
          <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" className="fill-current" strokeLinejoin="round" />
          <path d="M15.5 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" />
        </svg>
        {t.withSound}
        <span className="font-normal">{time}</span>
      </button>

      <dialog
        ref={dialog}
        onClose={hide}
        onClick={(e) => e.target === dialog.current && dialog.current?.close()}
        aria-label={t.titled(title)}
        className="m-auto max-h-none max-w-none overflow-visible bg-transparent p-0"
      >
        {open && (
          <div className="flex flex-col items-center gap-3">
            <video autoPlay controls playsInline poster={sound.poster} aria-label={sound.alt?.[lang] ?? t.titled(title)} className="aspect-video max-h-[calc(100dvh-6rem)] w-[min(96vw,72rem)] rounded-(--radius-screen) bg-[#0f0f0f]">
              <source src={sound.webm} type="video/webm" />
              <source src={sound.mp4} type="video/mp4" />
            </video>
            <button type="button" onClick={() => dialog.current?.close()} className="btn btn-primary">
              {dict.common.close}
            </button>
          </div>
        )}
      </dialog>
    </>
  );
}
