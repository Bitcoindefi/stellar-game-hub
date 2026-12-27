"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useLang, useT } from "@/components/i18n/I18nProvider";
import { getScreens } from "@/lib/games/screens";
import { trailerOf, type TrailerFiles } from "@/lib/games/trailers";
import { FallbackImage } from "./FallbackImage";

/** Cuánto se queda el mouse sobre una card antes de bajar su video: pasar de largo no cuenta. */
const HOVER_DELAY_MS = 220;
/** Qué parte del marco tiene que estar a la vista para arrancar solo. */
const IN_VIEW = 0.6;

/**
 * El tráiler de un juego, sin sonido (public/trailers/<id>/).
 *
 *  - "hover": sobre la imagen de una card. No pone nada hasta que el mouse (o
 *    el foco del teclado) se queda en la card; al salir, el video se va y
 *    vuelve a verse lo de abajo. El padre tiene que ser `relative`.
 *  - "view": arranca solo cuando está a la vista y frena cuando sale.
 *  - "click": el primer cuadro y un botón de ver.
 *
 * El video se baja recién cuando va a verse. Con movimiento reducido o ahorro
 * de datos ninguno arranca solo: "hover" no hace nada y "view" se comporta
 * como "click". Si el juego no tiene tráiler, o el video falla, queda su
 * captura, sin botón. Si tampoco tiene captura, no pone nada. Con
 * `still={false}` esa imagen la pone el padre, abajo. `files` es para un video
 * que no está en trailers.json, como el de la comunidad.
 */
export function Trailer({
  id,
  mode,
  still = true,
  files,
  className = "",
}: {
  id: string;
  mode: "hover" | "view" | "click";
  still?: boolean;
  files?: TrailerFiles | null;
  className?: string;
}) {
  const trailer = files ?? trailerOf(id);
  if (mode === "hover") return trailer && <HoverTrailer trailer={trailer} className={className} />;
  if (!trailer && !(still && getScreens(id).wide[0])) return null;
  return <StageTrailer id={id} trailer={trailer} auto={mode === "view"} withStill={still} className={className} />;
}

/** Los dos formatos, del que menos pesa al que anda en todos lados. */
function Sources({ trailer, onError }: { trailer: TrailerFiles; onError: () => void }) {
  return (
    <>
      {/* El aviso de error llega por cada <source>: el que importa es el último. */}
      {trailer.webm && <source src={trailer.webm} type="video/webm" onError={trailer.mp4 ? undefined : onError} />}
      {trailer.mp4 && <source src={trailer.mp4} type="video/mp4" onError={onError} />}
    </>
  );
}

function HoverTrailer({ trailer, className }: { trailer: TrailerFiles; className: string }) {
  const anchor = useRef<HTMLSpanElement>(null);
  const calm = useCalm();
  const [over, setOver] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);

  // El área es la card entera, no sólo la imagen: su link o, si no hay, el padre.
  useEffect(() => {
    const host = anchor.current?.closest("a") ?? anchor.current?.parentElement;
    if (!host || calm || failed) return;
    let timer = 0;
    const enter = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setOver(true), HOVER_DELAY_MS);
    };
    const leave = () => {
      window.clearTimeout(timer);
      setOver(false);
      setPlaying(false);
    };
    // Un dedo no pasa por encima: toca. El foco cuenta sólo si vino del teclado.
    const pointer = (event: PointerEvent) => event.pointerType === "mouse" && enter();
    const focus = () => host.matches(":focus-visible") && enter();
    host.addEventListener("pointerenter", pointer);
    host.addEventListener("pointerleave", leave);
    host.addEventListener("focusin", focus);
    host.addEventListener("focusout", leave);
    return () => {
      leave();
      host.removeEventListener("pointerenter", pointer);
      host.removeEventListener("pointerleave", leave);
      host.removeEventListener("focusin", focus);
      host.removeEventListener("focusout", leave);
    };
  }, [calm, failed]);

  return (
    <span ref={anchor} aria-hidden="true" className={`pointer-events-none absolute inset-0 ${className}`}>
      {over && (
        <video
          autoPlay
          muted
          loop
          playsInline
          disablePictureInPicture
          onPlaying={() => setPlaying(true)}
          className={`h-full w-full object-cover transition-opacity duration-200 ${playing ? "opacity-100" : "opacity-0"}`}
        >
          <Sources trailer={trailer} onError={() => setFailed(true)} />
        </video>
      )}
    </span>
  );
}

function StageTrailer({ id, trailer, auto, withStill, className }: { id: string; trailer: TrailerFiles | null; auto: boolean; withStill: boolean; className: string }) {
  const t = useT().trailers;
  const lang = useLang();
  const calm = useCalm();
  const frame = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  /** Lo que pidió la persona con el botón. null: todavía nada. */
  const [asked, setAsked] = useState<"play" | "pause" | null>(null);
  const [inView, setInView] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!frame.current) return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: IN_VIEW });
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, []);

  const wanted = inView && (asked === "play" || (asked === null && auto && !calm));
  // El video entra a la página la primera vez que hace falta y después se queda.
  const [loaded, setLoaded] = useState(false);
  if (wanted && !loaded) setLoaded(true);

  const sync = useCallback(
    (el: HTMLVideoElement | null) => {
      video.current = el;
      if (!el) return;
      // El navegador puede negarse a arrancar (modo de bajo consumo): queda el botón de ver.
      if (wanted) void el.play().catch(() => {});
      else el.pause();
    },
    [wanted],
  );

  const still = withStill ? (trailer?.poster ?? getScreens(id).wide[0]) : null;
  const alt = trailer?.alt[lang] ?? "";
  const on = asked ? asked === "play" : playing;

  return (
    <div ref={frame} className={`relative overflow-hidden ${withStill ? "bg-surface-2" : ""} ${className || "aspect-video w-full"}`}>
      {still && <FallbackImage key={still} src={still} alt={loaded && !failed ? "" : alt} className="absolute inset-0 h-full w-full object-cover" />}
      {trailer && loaded && !failed && (
        <video
          ref={sync}
          muted
          loop
          playsInline
          disablePictureInPicture
          aria-label={alt}
          onPlaying={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onError={() => setFailed(true)}
          className="absolute inset-0 h-full w-full object-cover"
        >
          <Sources trailer={trailer} onError={() => setFailed(true)} />
        </video>
      )}
      {trailer && !failed && (
        <button type="button" onClick={() => setAsked(on ? "pause" : "play")} aria-label={on ? t.pause : t.play} className="btn btn-secondary btn-icon absolute bottom-3 right-3">
          <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4 fill-current">
            <path d={on ? "M6 4h4v16H6zM14 4h4v16h-4z" : "M7 4l13 8-13 8z"} />
          </svg>
        </button>
      )}
    </div>
  );
}

const REDUCED = "(prefers-reduced-motion: reduce), (prefers-reduced-data: reduce)";

type Connection = EventTarget & { saveData?: boolean };
const connection = () => (navigator as Navigator & { connection?: Connection }).connection;

function subscribeCalm(onChange: () => void) {
  const query = window.matchMedia(REDUCED);
  query.addEventListener("change", onChange);
  connection()?.addEventListener?.("change", onChange);
  return () => {
    query.removeEventListener("change", onChange);
    connection()?.removeEventListener?.("change", onChange);
  };
}

/** true si la persona pidió menos movimiento o gastar menos datos. En el servidor, true: nada arranca antes de saberlo. */
function useCalm() {
  return useSyncExternalStore(
    subscribeCalm,
    () => window.matchMedia(REDUCED).matches || connection()?.saveData === true,
    () => true,
  );
}
