"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { isExternal, type GameManifest } from "@/lib/games/types";
import { CoverArt } from "@/components/games/CoverArt";
import { useAuth } from "@/components/auth/AuthProvider";
import { parseHubMessage } from "@/lib/hub-protocol";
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

/** Pasado este tiempo sin terminar de cargar, se ofrece una salida. */
const SLOW_MS = 10_000;

const noopSubscribe = () => () => {};

const PORTRAIT_PHONE = "(orientation: portrait) and (max-width: 640px)";
function subscribePortrait(cb: () => void) {
  const mq = window.matchMedia(PORTRAIT_PHONE);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

const formatScore = (n: number) => n.toLocaleString("es-AR");

export function GamePlayer({ game }: { game: GameManifest }) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const { session, profile, profileId, ready } = useAuth();
  const progress = usePlayerProgress(profileId)[game.id];
  const [score, setScore] = useState<number | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [slow, setSlow] = useState(false);
  const [hintDismissed, setHintDismissed] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const external = isExternal(game);
  const blocked = game.embeddable === false;
  const canFullscreen = useSyncExternalStore(
    noopSubscribe,
    () => Boolean(document.fullscreenEnabled),
    () => false,
  );
  const portraitPhone = useSyncExternalStore(
    subscribePortrait,
    () => window.matchMedia(PORTRAIT_PHONE).matches,
    () => false,
  );
  const showRotateHint = game.orientation === "landscape" && portraitPhone && !hintDismissed && !blocked;

  const toast = useCallback((title: string, body: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, title, body }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);

  // Una partida por visita. Espera a que la sesión guardada termine de
  // restaurarse, para no anotarla primero como invitado y después de nuevo con
  // la cuenta; el ref evita el doble conteo si el efecto vuelve a correr.
  const launched = useRef<string | null>(null);
  useEffect(() => {
    if (!ready || launched.current === game.id) return;
    launched.current = game.id;
    recordLaunch(profileId, game.id);
  }, [ready, profileId, game.id]);

  // El src se asigna recién después de hidratar. Si viniera en el HTML del
  // servidor, el iframe podría terminar de cargar antes de que React conecte
  // onLoad y el juego quedaría tapado por la pantalla de carga.
  useEffect(() => {
    if (frameRef.current) frameRef.current.src = game.entry;
  }, [game.entry]);

  useEffect(() => {
    if (loaded || blocked) return;
    const t = setTimeout(() => setSlow(true), SLOW_MS);
    return () => clearTimeout(t);
  }, [loaded, blocked]);

  // Referencias vivas para el handler, sin re-suscribir en cada render.
  const address = session?.address ?? null;
  const live = useRef({ profileId, name: profile.displayName, address });
  useEffect(() => {
    live.current = { profileId, name: profile.displayName, address };
  }, [profileId, profile.displayName, address]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== frameRef.current?.contentWindow) return;
      const msg = parseHubMessage(event.data);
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
            if (recordScore(pid, game.id, msg.score)) toast("Nuevo récord", `${formatScore(Math.floor(msg.score))} puntos`);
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
    setSlow(false);
    if (frameRef.current) frameRef.current.src = game.entry;
  };

  return (
    <div className="flex h-dvh flex-col bg-black">
      <header className="flex items-center gap-2 border-b border-line bg-bg px-2 py-2 sm:gap-3 sm:px-4">
        <Link
          href={`/games/${game.id}`}
          aria-label={`Salir de ${game.title}`}
          className="flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-2 text-sm font-semibold text-muted hover:bg-surface-2 hover:text-text"
        >
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 5l-7 7 7 7" />
          </svg>
          <span className="hidden sm:inline">Salir</span>
        </Link>
        <div className="min-w-0">
          <p className="heading truncate text-base">{game.title}</p>
          <p className="hidden truncate text-xs text-faint sm:block">{game.author.name}</p>
        </div>
        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
          {game.sdk && (
            <dl className="flex items-center gap-3 rounded-lg bg-surface px-3 py-1.5 text-xs sm:gap-4">
              <div className="flex items-baseline gap-1.5">
                <dt className="text-faint">Puntaje</dt>
                <dd className="score text-base leading-none">{score === null ? "-" : formatScore(score)}</dd>
              </div>
              <div className="flex items-baseline gap-1.5">
                <dt className="text-faint">Récord</dt>
                <dd className="score text-base leading-none text-accent">{formatScore(progress?.bestScore ?? 0)}</dd>
              </div>
            </dl>
          )}
          {!blocked && (
            <ToolButton onClick={restart} label="Reiniciar">
              <path d="M20 12a8 8 0 1 1-2.34-5.66" />
              <path d="M20 4v5h-5" />
            </ToolButton>
          )}
          {external && !blocked && (
            <a
              href={game.entry}
              target="_blank"
              rel="noreferrer"
              aria-label="Abrir en una pestaña nueva"
              title="Si tu wallet no responde adentro del hub, abrilo en una pestaña"
              className="flex items-center gap-2 whitespace-nowrap rounded-lg bg-surface-2 px-3 py-2 text-sm font-semibold hover:bg-surface-3"
            >
              <ToolIcon>
                <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
              </ToolIcon>
              <span className="hidden lg:inline">Abrir en pestaña</span>
            </a>
          )}
          {/* iPhone no permite fullscreen fuera de <video>: ahí el botón no aparece. */}
          {canFullscreen && !blocked && (
            <ToolButton onClick={fullscreen} label="Pantalla completa" primary>
              <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
            </ToolButton>
          )}
        </div>
      </header>

      {showRotateHint && (
        <div className="flex items-center gap-3 border-b border-line bg-surface px-4 py-2 text-sm">
          <p className="flex-1 text-muted">Este juego se ve mejor con el celular en horizontal.</p>
          <button type="button" onClick={() => setHintDismissed(true)} className="shrink-0 rounded-md px-2 py-1 font-semibold hover:bg-surface-2">
            Entendido
          </button>
        </div>
      )}

      <div ref={stageRef} className="relative flex-1 bg-black">
        {blocked ? (
          <div className="absolute inset-0">
            <CoverArt game={game} variant="hero" className="opacity-35" />
            <div className="absolute inset-0 grid place-items-center p-6 text-center">
              <div className="max-w-md rounded-(--radius-panel) border border-line bg-bg/90 p-6 backdrop-blur">
                <p className="heading text-2xl">{game.title} se juega en su sitio</p>
                <p className="mt-2 text-muted">
                  Su página no permite abrirse dentro de otra web, así que se abre en una pestaña nueva.
                </p>
                <a
                  href={game.entry}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-5 inline-block rounded-lg bg-accent px-6 py-3 font-bold text-accent-ink hover:brightness-95"
                >
                  Abrir {game.title}
                </a>
              </div>
            </div>
          </div>
        ) : (
          <>
            {!loaded && (
              <div className="absolute inset-0" role="status">
                <CoverArt game={game} variant="hero" alt="" className="scale-105 opacity-30 blur-md" />
                <div className="absolute inset-0 grid place-items-center p-6 text-center">
                  <div>
                    <span
                      aria-hidden="true"
                      className="mx-auto block h-9 w-9 rounded-full border-[3px] border-text/20 border-t-accent"
                      style={{ animation: "spin-slow 900ms linear infinite" }}
                    />
                    <p className="heading mt-4 text-xl">Cargando {game.title}</p>
                    {slow && (
                      <p className="mx-auto mt-2 max-w-xs text-sm text-muted">
                        Está tardando más de lo normal.{" "}
                        {external ? (
                          <a href={game.entry} target="_blank" rel="noreferrer" className="font-semibold text-text underline underline-offset-4">
                            Abrirlo en una pestaña nueva
                          </a>
                        ) : (
                          <button type="button" onClick={restart} className="font-semibold text-text underline underline-offset-4">
                            Reintentar
                          </button>
                        )}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}
            <iframe
              ref={frameRef}
              title={game.title}
              onLoad={() => {
                // El primer load es el del iframe vacío, antes de asignar el src.
                if (!frameRef.current?.getAttribute("src")) return;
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

      <div aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col items-end gap-2">
        {toasts.map((t) => (
          <div key={t.id} className="animate-toast rounded-(--radius-panel) border border-accent/40 bg-surface px-4 py-3 shadow-2xl">
            <p className="text-xs font-semibold text-accent">{t.title}</p>
            <p className="font-semibold">{t.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function ToolIcon({ children }: { children: React.ReactNode }) {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  );
}

function ToolButton({
  onClick,
  label,
  primary,
  children,
}: {
  onClick: () => void;
  label: string;
  primary?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold ${
        primary ? "bg-accent text-accent-ink hover:brightness-95" : "bg-surface-2 hover:bg-surface-3"
      }`}
    >
      <ToolIcon>{children}</ToolIcon>
      <span className="hidden lg:inline">{label}</span>
    </button>
  );
}
