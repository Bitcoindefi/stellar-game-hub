"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { isExternal, type GameManifest } from "@/lib/games/types";
import { CoverArt } from "@/components/games/CoverArt";
import { useAuth } from "@/components/auth/AuthProvider";
import { recordAchievement, recordLaunch, recordScore, usePlayerProgress } from "@/lib/progress";

/**
 * El launcher en sí. Carga el build web del juego en un iframe con sandbox y,
 * si el juego usa el SDK del hub, recibe sus eventos por postMessage.
 *
 * Seguridad: el iframe NO tiene allow-same-origin, así que el juego corre con
 * origen opaco y no puede leer el localStorage ni la sesión del hub, aunque
 * esté servido desde el mismo dominio. Por eso los mensajes se validan por
 * `event.source` (la ventana del iframe) y no por origen.
 */

type Toast = { id: number; title: string; body: string };

/*
 * Dos perfiles de sandbox:
 *  - Local (servido desde este dominio): SIN allow-same-origin. Con el mismo
 *    origen que el hub, allow-scripts + allow-same-origin le daría acceso a la
 *    sesión del jugador. Corre con origen opaco.
 *  - Externo (otro dominio): CON allow-same-origin, que acá significa "su propio
 *    origen", no el nuestro. Así conserva su storage, su login y sus wallets, y
 *    sigue sin poder leer nada del hub. Puede abrir popups (wallets web) y
 *    usar passkeys.
 */
const SANDBOX_LOCAL = "allow-scripts allow-pointer-lock";
const SANDBOX_EXTERNAL =
  "allow-scripts allow-same-origin allow-forms allow-modals allow-pointer-lock allow-popups allow-popups-to-escape-sandbox";
const ALLOW_LOCAL = "autoplay; gamepad; fullscreen";
const ALLOW_EXTERNAL =
  "autoplay; gamepad; fullscreen; clipboard-write; publickey-credentials-get; publickey-credentials-create; xr-spatial-tracking";

const noopSubscribe = () => () => {};

type HubMessage =
  | { type: "sgh:ready" }
  | { type: "sgh:score"; value: number }
  | { type: "sgh:achievement"; id: string }
  | { type: "sgh:gameover"; score?: number };

function parseMessage(data: unknown): HubMessage | null {
  if (!data || typeof data !== "object") return null;
  const m = data as Record<string, unknown>;
  switch (m.type) {
    case "sgh:ready":
      return { type: "sgh:ready" };
    case "sgh:score":
      return typeof m.value === "number" ? { type: "sgh:score", value: m.value } : null;
    case "sgh:achievement":
      return typeof m.id === "string" ? { type: "sgh:achievement", id: m.id } : null;
    case "sgh:gameover":
      return { type: "sgh:gameover", score: typeof m.score === "number" ? m.score : undefined };
    default:
      return null;
  }
}

export function GamePlayer({ game }: { game: GameManifest }) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const { session, profile, profileId } = useAuth();
  const progress = usePlayerProgress(profileId)[game.id];
  const [score, setScore] = useState<number | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const external = isExternal(game);
  const blocked = game.embeddable === false;
  const canFullscreen = useSyncExternalStore(
    noopSubscribe,
    () => Boolean(document.fullscreenEnabled),
    () => false,
  );

  const toast = useCallback((title: string, body: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, title, body }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);

  useEffect(() => {
    recordLaunch(profileId, game.id);
  }, [profileId, game.id]);

  // El src se asigna recién después de hidratar. Si viniera en el HTML del
  // servidor, el iframe podría terminar de cargar antes de que React conecte
  // onLoad y el juego quedaría tapado por la pantalla de carga.
  useEffect(() => {
    if (frameRef.current) frameRef.current.src = game.entry;
  }, [game.entry]);

  // Referencias vivas para el handler, sin re-suscribir en cada render.
  const address = session?.address ?? null;
  const live = useRef({ profileId, name: profile.displayName, address });
  useEffect(() => {
    live.current = { profileId, name: profile.displayName, address };
  }, [profileId, profile.displayName, address]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== frameRef.current?.contentWindow) return;
      const msg = parseMessage(event.data);
      if (!msg) return;
      const { profileId: pid, name, address } = live.current;

      switch (msg.type) {
        case "sgh:ready":
          frameRef.current?.contentWindow?.postMessage(
            { type: "sgh:init", player: { name, address }, gameId: game.id },
            "*",
          );
          break;
        case "sgh:score":
          setScore(Math.floor(msg.value));
          break;
        case "sgh:gameover":
          if (msg.score !== undefined) {
            setScore(Math.floor(msg.score));
            if (recordScore(pid, game.id, msg.score)) toast("Nuevo récord", `${Math.floor(msg.score)} puntos`);
          }
          break;
        case "sgh:achievement": {
          const a = game.achievements.find((x) => x.id === msg.id);
          if (a && recordAchievement(pid, game.id, a.id)) toast("Logro desbloqueado", a.title);
          break;
        }
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [game, toast]);

  const fullscreen = () => {
    const el = stageRef.current;
    if (!el) return;
    if (document.fullscreenElement) document.exitFullscreen();
    else el.requestFullscreen?.().catch(() => {});
  };

  const restart = () => {
    setScore(null);
    setLoaded(false);
    if (frameRef.current) frameRef.current.src = game.entry;
  };

  return (
    <div className="flex h-dvh flex-col bg-black">
      <header className="flex items-center gap-3 border-b border-line bg-bg px-3 py-2 sm:px-5">
        <Link href={`/games/${game.id}`} className="shrink-0 whitespace-nowrap rounded-lg px-2 py-1.5 text-sm font-semibold text-muted hover:bg-surface-2 hover:text-text">
          ← Salir
        </Link>
        <div className="min-w-0">
          <p className="truncate text-sm font-extrabold">{game.title}</p>
          <p className="truncate text-[11px] text-faint">
            {game.author.name} · {game.license}
          </p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          {game.sdk && (
            <div className="hidden items-center gap-4 rounded-lg bg-surface px-3 py-1.5 text-xs sm:flex">
              <span>
                <span className="text-faint">Puntaje </span>
                <span className="font-mono font-bold">{score ?? "-"}</span>
              </span>
              <span>
                <span className="text-faint">Récord </span>
                <span className="font-mono font-bold text-accent">{progress?.bestScore ?? 0}</span>
              </span>
            </div>
          )}
          <button
            type="button"
            onClick={restart}
            aria-label="Reiniciar"
            hidden={blocked}
            className="whitespace-nowrap rounded-lg bg-surface-2 px-3 py-1.5 text-xs font-bold hover:bg-surface-3"
          >
            <svg aria-hidden="true" className="sm:hidden" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
              <path d="M20 12a8 8 0 1 1-2.34-5.66" />
              <path d="M20 4v5h-5" />
            </svg>
            <span className="hidden sm:inline">Reiniciar</span>
          </button>
          {external && (
            <a
              href={game.entry}
              target="_blank"
              rel="noreferrer"
              aria-label="Abrir en una pestaña nueva"
              title="Si tu wallet no responde adentro del hub, abrilo en una pestaña"
              className="whitespace-nowrap rounded-lg bg-surface-2 px-3 py-1.5 text-xs font-bold hover:bg-surface-3"
            >
              <svg aria-hidden="true" className="sm:hidden" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
              </svg>
              <span className="hidden sm:inline">Abrir en pestaña</span>
            </a>
          )}
          {/* iPhone no permite fullscreen fuera de <video>: ahí el botón no aparece. */}
          {canFullscreen && !blocked && (
            <button
              type="button"
              onClick={fullscreen}
              aria-label="Pantalla completa"
              className="whitespace-nowrap rounded-lg bg-accent px-3 py-1.5 text-xs font-extrabold text-accent-ink"
            >
              <svg aria-hidden="true" className="sm:hidden" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
              </svg>
              <span className="hidden sm:inline">Pantalla completa</span>
            </button>
          )}
        </div>
      </header>

      <div ref={stageRef} className="relative flex-1 bg-black">
        {blocked ? (
          <div className="absolute inset-0">
            <CoverArt game={game} variant="hero" className="opacity-40" />
            <div className="absolute inset-0 grid place-items-center p-6 text-center">
              <div className="max-w-md rounded-2xl border border-line bg-bg/85 p-6 backdrop-blur">
                <p className="text-xl font-black tracking-tight">{game.title} se juega en su sitio</p>
                <p className="mt-2 text-sm text-muted">
                  Su página no permite abrirse dentro de otra web, así que el hub la abre en una pestaña nueva.
                </p>
                <a
                  href={game.entry}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-5 inline-block rounded-lg bg-accent px-6 py-3 text-sm font-extrabold text-accent-ink hover:brightness-95"
                >
                  Abrir {game.title}
                </a>
              </div>
            </div>
          </div>
        ) : (
          <>
        {!loaded && (
          <div className="absolute inset-0 grid place-items-center text-sm text-muted">Cargando {game.title}…</div>
        )}
        <iframe
          ref={frameRef}
          title={game.title}
          onLoad={() => {
            setLoaded(true);
            // Los juegos de teclado responden sin que haya que hacer clic primero.
            frameRef.current?.focus();
          }}
          sandbox={external ? SANDBOX_EXTERNAL : SANDBOX_LOCAL}
          allow={external ? ALLOW_EXTERNAL : ALLOW_LOCAL}
          referrerPolicy="strict-origin-when-cross-origin"
          className={`absolute inset-0 h-full w-full border-0 transition-opacity ${loaded ? "opacity-100" : "opacity-0"}`}
        />
          </>
        )}
      </div>

      <div aria-live="polite" className="pointer-events-none fixed bottom-4 right-4 z-50 flex flex-col gap-2">
        {toasts.map((t) => (
          <div key={t.id} className="animate-toast rounded-xl border border-accent/40 bg-surface px-4 py-3 shadow-2xl">
            <p className="text-[11px] font-bold uppercase tracking-wider text-accent">{t.title}</p>
            <p className="text-sm font-bold">{t.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
