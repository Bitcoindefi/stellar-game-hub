"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { GameIcon } from "@/components/games/GameCard";
import { useLang, useT } from "@/components/i18n/I18nProvider";
import { Link } from "@/components/i18n/Link";
import { localize } from "@/lib/games/i18n";
import { nextGames } from "@/lib/games/shelves";
import type { GameManifest } from "@/lib/games/types";
import { usePlayerProgress } from "@/lib/progress";
import { useRemovedGames } from "@/lib/takedowns/client";

const COARSE = "(pointer: coarse)";
function subscribePointer(cb: () => void) {
  const mq = window.matchMedia(COARSE);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

/**
 * "Otro juego", en la barra del launcher: cuatro juegos que se abren de una,
 * sin volver a la tienda. El juego sigue cargado atrás, así que cerrarlo no
 * pierde nada. En un celular guarda también lo que no entra en la barra:
 * reiniciar, abrir en una pestaña (`tabHref`) y reportar.
 */
export function NextGames({ game, tabHref, onRestart }: { game: GameManifest; tabHref: string | null; onRestart: (() => void) | null }) {
  const dict = useT();
  const t = dict.play;
  const lang = useLang();
  const { profileId } = useAuth();
  const progress = usePlayerProgress(profileId);
  const removed = useRemovedGames();
  const touch = useSyncExternalStore(subscribePointer, () => window.matchMedia(COARSE).matches, () => false);
  const dialog = useRef<HTMLDialogElement>(null);
  // La lista se arma al abrir: las tapas no se bajan mientras el juego carga.
  const [open, setOpen] = useState(false);
  // Next guarda escondida la página que se deja: sin esto, al volver atrás el panel seguía abierto.
  useEffect(() => {
    const panel = dialog.current;
    return () => panel?.close();
  }, []);
  const show = () => {
    setOpen(true);
    dialog.current?.showModal();
  };

  return (
    <>
      <button type="button" onClick={show} aria-haspopup="dialog" className="btn btn-secondary btn-sm shrink-0 px-3">
        {t.another}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="otro-juego"
        onClose={() => setOpen(false)}
        // Un toque afuera del panel lo cierra: el fondo es el propio <dialog>.
        onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}
        className="m-auto max-h-[calc(100dvh-32px)] w-[min(420px,calc(100vw-32px))] overflow-y-auto rounded-(--radius-panel) bg-surface text-text"
      >
        <div className="p-5">
          <h2 id="otro-juego" className="heading text-lg">
            {t.anotherTitle}
          </h2>
          <ul className="mt-3">
            {open &&
              nextGames(game, { progress, removed, touch }).map((next) => {
                const g = localize(next, lang);
                return (
                  <li key={g.id}>
                    <Link href={`/play/${g.id}`} className="-mx-2 flex items-center gap-3.5 rounded-(--radius-screen) p-2 hover:bg-surface-2">
                      <GameIcon game={g} />
                      <span className="min-w-0">
                        <span className="heading block truncate text-[1.0625rem]">{g.title}</span>
                        <span className="mt-0.5 line-clamp-2 text-sm leading-snug text-muted">{g.tagline}</span>
                      </span>
                    </Link>
                  </li>
                );
              })}
          </ul>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/explorar" className="btn btn-primary flex-1">
              {t.allGames}
            </Link>
            <button type="button" onClick={() => dialog.current?.close()} className="btn btn-secondary flex-1">
              {dict.common.close}
            </button>
          </div>
          <div className="mt-4 flex flex-wrap gap-x-5 border-t border-line pt-2 text-sm sm:hidden">
            {onRestart && (
              <button
                type="button"
                onClick={() => {
                  dialog.current?.close();
                  onRestart();
                }}
                className="link py-2"
              >
                {t.restart}
              </button>
            )}
            {tabHref && (
              <a href={tabHref} target="_blank" rel="noreferrer" title={t.newTabHint} className="link py-2">
                {t.newTab}
              </a>
            )}
            <Link href={`/legal/takedown?juego=${encodeURIComponent(game.id)}`} target="_blank" rel="noreferrer" className="link py-2">
              {t.report}
            </Link>
          </div>
        </div>
      </dialog>
    </>
  );
}
