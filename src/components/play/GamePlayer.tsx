"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { isExternal, type GameManifest } from "@/lib/games/types";
import { CoverArt } from "@/components/games/CoverArt";
import { Web3Disclosure } from "@/components/games/Web3Disclosure";
import { useAuth } from "@/components/auth/AuthProvider";
import { useT } from "@/components/i18n/I18nProvider";
import { Link } from "@/components/i18n/Link";
import { acknowledge, gateStatus, parseAcks, WEB3_NOTICE_KEY } from "@/lib/games/web3-gate";
import { parseHubMessage } from "@/lib/hub-protocol";
import { recordAchievement, recordLaunch, recordScore, usePlayerProgress } from "@/lib/progress";
import { reportScore } from "@/lib/rankings/client";

/**
 * El launcher en sí. Carga el build web del juego en un iframe con sandbox y,
 * si el juego usa el SDK del hub, recibe sus eventos por postMessage.
 *
 * Seguridad: el iframe NO tiene allow-same-origin, así que el juego corre con
 * origen opaco y no puede leer el localStorage ni la sesión del hub, aunque
 * esté servido desde el mismo dominio. Por eso los mensajes se validan por
 * `event.source` (la ventana del iframe); en los juegos de otro dominio se
 * comprueba además que vengan del origen del juego.
 *
 * Ranking: cada récord nuevo de un jugador con cuenta se manda a la tabla del
 * juego. Al abrir el juego se manda también el récord que esa cuenta ya tenía
 * guardado en el dispositivo, por si un envío anterior no llegó.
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

/*
 * Los avisos de Web3 ya vistos, guardados en el navegador. Se leen con
 * useSyncExternalStore: en el servidor no hay nada guardado (null) y el
 * launcher espera a hidratar antes de decidir si muestra el aviso.
 */
const NOTICE_EVENT = "sgh:web3-avisos";
function subscribeNotices(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(NOTICE_EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(NOTICE_EVENT, cb);
  };
}
function readNotices() {
  try {
    return localStorage.getItem(WEB3_NOTICE_KEY) ?? "";
  } catch {
    return "";
  }
}

const PORTRAIT_PHONE = "(orientation: portrait) and (max-width: 640px)";
function subscribePortrait(cb: () => void) {
  const mq = window.matchMedia(PORTRAIT_PHONE);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

export function GamePlayer({ game }: { game: GameManifest }) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const { session, profile, profileId, ready } = useAuth();
  const dict = useT();
  const t = dict.play;
  const formatScore = useCallback((n: number) => n.toLocaleString(dict.locale), [dict.locale]);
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
  // Antes del primer juego Web3, un aviso (y 18+ si corresponde). Sin hidratar
  // todavía, null: no se abre nada hasta saber si el aviso ya se vio.
  const noticesRaw = useSyncExternalStore(subscribeNotices, readNotices, () => null);
  const gate = noticesRaw === null ? "pending" : gateStatus(game, parseAcks(noticesRaw));
  const open = gate === "open";
  const [adult, setAdult] = useState(false);
  const acceptNotice = () => {
    const next = acknowledge(parseAcks(readNotices()), game, adult);
    try {
      localStorage.setItem(WEB3_NOTICE_KEY, JSON.stringify(next));
    } catch {
      // Sin storage (modo privado estricto): el aviso vuelve la próxima vez.
    }
    window.dispatchEvent(new Event(NOTICE_EVENT));
  };
  const showRotateHint = game.orientation === "landscape" && portraitPhone && !hintDismissed && !blocked && open;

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
    if (!ready || !open || launched.current === game.id) return;
    launched.current = game.id;
    recordLaunch(profileId, game.id);
  }, [ready, open, profileId, game.id]);

  // El src se asigna recién después de hidratar. Si viniera en el HTML del
  // servidor, el iframe podría terminar de cargar antes de que React conecte
  // onLoad y el juego quedaría tapado por la pantalla de carga.
  // El iframe recién existe cuando el aviso de Web3 (si hay) quedó atrás.
  useEffect(() => {
    if (open && frameRef.current) frameRef.current.src = game.entry;
  }, [game.entry, open]);

  useEffect(() => {
    if (loaded || blocked || !open) return;
    const t = setTimeout(() => setSlow(true), SLOW_MS);
    return () => clearTimeout(t);
  }, [loaded, blocked, open]);

  // Referencias vivas para el handler, sin re-suscribir en cada render.
  const address = session?.address ?? null;
  const live = useRef({ profileId, name: profile.displayName, address });
  useEffect(() => {
    live.current = { profileId, name: profile.displayName, address };
  }, [profileId, profile.displayName, address]);

  // El récord guardado en el dispositivo, al ranking: una vez por cuenta y juego.
  const synced = useRef<string | null>(null);
  const best = progress?.bestScore ?? 0;
  useEffect(() => {
    if (!ready || !game.sdk || !address || best <= 0) return;
    const key = `${address}:${game.id}`;
    if (synced.current === key) return;
    synced.current = key;
    void reportScore(game.id, best, address, live.current.name);
  }, [ready, game.sdk, game.id, address, best]);

  useEffect(() => {
    const gameOrigin = external ? new URL(game.entry).origin : null;

    // Anota un puntaje: el récord local y, si hay cuenta, el ranking.
    const save = (value: number) => {
      const { profileId: pid, name, address } = live.current;
      if (!recordScore(pid, game.id, value)) return;
      toast(t.toastRecord, t.points(formatScore(Math.floor(value))));
      if (address) {
        synced.current = `${address}:${game.id}`;
        void reportScore(game.id, value, address, name);
      }
    };

    const onMessage = (event: MessageEvent) => {
      if (event.source !== frameRef.current?.contentWindow) return;
      if (gameOrigin && event.origin !== gameOrigin) return;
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
            save(msg.score);
          }
          break;
        case "sgh:record":
          setScore(Math.floor(msg.score));
          save(msg.score);
          break;
        case "sgh:achievement": {
          const a = game.achievements.find((x) => x.id === msg.id);
          if (a && recordAchievement(pid, game.id, a.id)) toast(t.toastAchievement, a.title);
          break;
        }
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [game, external, toast, t, formatScore]);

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
      <header className="flex h-12 items-center gap-2 bg-surface px-2 sm:gap-3 sm:px-3">
        <Link href={`/games/${game.id}`} aria-label={t.exit(game.title)} className="btn btn-ghost btn-sm shrink-0 px-2">
          <ToolIcon>
            <path d="M15 5l-7 7 7 7" />
          </ToolIcon>
          <span className="hidden sm:inline">{t.exitShort}</span>
        </Link>
        <p className="min-w-0 truncate text-[0.9375rem] font-semibold">{game.title}</p>
        <div className="ml-auto flex items-center gap-1.5">
          {game.sdk && (
            <dl className="mr-1 flex items-center gap-4 text-xs">
              <div className="flex items-baseline gap-1.5">
                <dt className="text-faint">{t.score}</dt>
                <dd className="score text-sm">{score === null ? "-" : formatScore(score)}</dd>
              </div>
              <div className="flex items-baseline gap-1.5">
                <dt className="text-faint">{t.record}</dt>
                <dd className="score text-sm text-accent">{formatScore(progress?.bestScore ?? 0)}</dd>
              </div>
            </dl>
          )}
          {!blocked && open && (
            <ToolButton onClick={restart} label={t.restart}>
              <path d="M20 12a8 8 0 1 1-2.34-5.66" />
              <path d="M20 4v5h-5" />
            </ToolButton>
          )}
          {external && !blocked && open && (
            <a href={game.entry} target="_blank" rel="noreferrer" aria-label={t.newTabLabel} title={t.newTabHint} className="btn btn-ghost btn-sm px-2 lg:px-3">
              <ToolIcon>
                <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
              </ToolIcon>
              <span className="hidden lg:inline">{t.newTab}</span>
            </a>
          )}
          {/* iPhone no permite fullscreen fuera de <video>: ahí el botón no aparece. */}
          {canFullscreen && !blocked && open && (
            <ToolButton onClick={fullscreen} label={t.fullscreen}>
              <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
            </ToolButton>
          )}
        </div>
      </header>

      {showRotateHint && (
        <div className="flex items-center gap-3 bg-surface-2 px-4 py-2 text-sm">
          <p className="flex-1 text-muted">{t.rotate}</p>
          <button type="button" onClick={() => setHintDismissed(true)} className="btn btn-secondary btn-sm shrink-0">
            {t.gotIt}
          </button>
        </div>
      )}

      <div ref={stageRef} className="relative flex-1 bg-black">
        {gate === "pending" ? (
          <div className="absolute inset-0">
            <CoverArt game={game} alt="" className="opacity-20" />
          </div>
        ) : !open ? (
          <div className="absolute inset-0">
            <CoverArt game={game} alt="" className="opacity-15" />
            <div className="absolute inset-0 grid overflow-y-auto p-4 [place-items:safe_center] sm:p-6">
              <section aria-labelledby="aviso-web3" className="w-full max-w-lg rounded-(--radius-panel) bg-surface p-5 sm:p-6">
                <h1 id="aviso-web3" className="heading text-xl">
                  {t.gateTitle(game.title)}
                </h1>
                <p className="mt-2 text-sm text-muted">{t.gateBody}</p>
                <Web3Disclosure game={game} t={dict} className="infobox mt-4" />
                {/*
                  La confirmación y los botones quedan pegados abajo: en un
                  celular el recuadro es más alto que la pantalla y la acción
                  tiene que verse sin scrollear.
                */}
                <div className="sticky bottom-0 -mx-5 -mb-5 mt-4 rounded-b-(--radius-panel) border-t border-line bg-surface px-5 pb-5 pt-4 sm:-mx-6 sm:-mb-6 sm:px-6 sm:pb-6">
                  {gate === "age" && (
                    <div className="mb-4">
                      <p className="text-sm text-muted">{t.gateAgeHint}</p>
                      <label className="mt-3 flex items-center gap-3 text-[0.9375rem]">
                        <input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} className="h-5 w-5 accent-current" />
                        {t.gateAge}
                      </label>
                    </div>
                  )}
                  <div className="flex flex-col gap-2 sm:flex-row-reverse">
                    <button type="button" onClick={acceptNotice} disabled={gate === "age" && !adult} className="btn btn-primary btn-lg sm:flex-1">
                      {t.gateContinue}
                    </button>
                    <Link href={`/games/${game.id}`} className="btn btn-secondary btn-lg sm:flex-1">
                      {t.gateBack}
                    </Link>
                  </div>
                </div>
              </section>
            </div>
          </div>
        ) : blocked ? (
          <div className="absolute inset-0">
            <CoverArt game={game} alt="" className="opacity-25" />
            <div className="absolute inset-0 grid place-items-center p-6 text-center">
              <div className="max-w-sm rounded-(--radius-panel) bg-surface p-6">
                <p className="heading text-xl">{t.blockedTitle(game.title)}</p>
                <p className="mt-2 text-sm text-muted">
                  {game.chain && game.chain.name !== "Stellar" ? t.otherChainBody(game.chain.name) : t.blockedBody}
                </p>
                <a href={game.entry} target="_blank" rel="noreferrer" className="btn btn-primary btn-lg btn-block mt-5">
                  {t.openGame(game.title)}
                </a>
              </div>
            </div>
          </div>
        ) : (
          <>
            {!loaded && (
              <div className="absolute inset-0" role="status">
                <CoverArt game={game} alt="" className="opacity-20" />
                <div className="absolute inset-0 grid place-items-center p-6 text-center">
                  <div>
                    <span
                      aria-hidden="true"
                      className="mx-auto block h-8 w-8 rounded-full border-2 border-surface-3 border-t-text"
                      style={{ animation: "spin-slow 800ms linear infinite" }}
                    />
                    <p className="heading mt-4 text-base">{t.loading(game.title)}</p>
                    {slow && (
                      <div className="mt-3">
                        <p className="text-sm text-muted">{t.slow}</p>
                        {external ? (
                          <a href={game.entry} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm mt-3">
                            {t.slowOpen}
                          </a>
                        ) : (
                          <button type="button" onClick={restart} className="btn btn-secondary btn-sm mt-3">
                            {dict.common.retry}
                          </button>
                        )}
                      </div>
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
        {toasts.map((item) => (
          <div key={item.id} className="animate-toast rounded-(--radius-screen) border border-line bg-surface-2 px-4 py-3">
            <p className="text-[0.8125rem] text-muted">{item.title}</p>
            <p className="font-medium">{item.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function ToolIcon({ children }: { children: React.ReactNode }) {
  return (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  );
}

function ToolButton({ onClick, label, children }: { onClick: () => void; label: string; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} className="btn btn-ghost btn-sm px-2 lg:px-3">
      <ToolIcon>{children}</ToolIcon>
      <span className="hidden lg:inline">{label}</span>
    </button>
  );
}
