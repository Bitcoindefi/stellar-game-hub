"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { isExternal, type GameManifest } from "@/lib/games/types";
import { CoverArt } from "@/components/games/CoverArt";
import { RealMoneyNotice, Web3Disclosure } from "@/components/games/Web3Disclosure";
import { useAuth } from "@/components/auth/AuthProvider";
import { SimulatedNotice } from "@/components/daily/Simulated";
import { useLang, useT } from "@/components/i18n/I18nProvider";
import { Link } from "@/components/i18n/Link";
import { acceptsRun, deliverInit, frameMessageDecision, framePolicy, freshFrameDoc, playerUrl, usesHubSdk } from "@/lib/games/frame-policy";
import { acknowledge, gateStatus, parseAcks, WEB3_NOTICE_KEY } from "@/lib/games/web3-gate";
import { screenButton } from "@/lib/games/screen-mode";
import { hasVerifiedRuns } from "@/lib/daily/game";
import { hubInit, parseHubMessage, type DailyInit, type ReplayInit, type RunMessage, type VerifiedMessage } from "@/lib/hub-protocol";
import { recordAchievement, recordLaunch, recordScore, usePlayerProgress } from "@/lib/progress";
import { reportScore } from "@/lib/rankings/client";
import { NextGames } from "./NextGames";
import { FAKE_ARCADE } from "@/lib/stellar/arcade";

/**
 * El launcher en sí. Carga el build web del juego en un iframe con sandbox y,
 * si el juego usa el SDK del hub (`sdk: true`), recibe sus eventos por
 * postMessage. Un juego sin SDK nunca recibe "sgh:init" con los datos del
 * jugador; de él sólo se acepta "sgh:open" (ver `frameMessageDecision`).
 *
 * Seguridad: el sandbox y los permisos salen de `framePolicy` (perfiles en
 * games/frame-policy.ts). Los mensajes se validan por `event.source` (la
 * ventana del iframe) y por origen: el del juego, los `messageOrigins` del
 * manifiesto, o "null" si el build corre con origen opaco. Los datos del
 * jugador se mandan sólo al origen validado o por el MessagePort del SDK,
 * nunca con targetOrigin "*". Con origen opaco se escucha sólo al primer
 * documento que carga el iframe (ver `frameMessageDecision`).
 *
 * El puntaje y el récord aparecen recién cuando el juego da señales del SDK:
 * un juego marcado con SDK cuyo build todavía no lo carga no muestra un
 * contador que nunca se mueve.
 *
 * Ranking: cada récord nuevo de un jugador con cuenta se manda a la tabla del
 * juego. Al abrir el juego se manda también el récord que esa cuenta ya tenía
 * guardado en el dispositivo, por si un envío anterior no llegó.
 *
 * Desafío diario y repeticiones (components/daily): `session` dice qué tablero
 * o qué partida se le manda al juego en "sgh:init". Una partida terminada
 * ("sgh:run") se acepta sólo si este launcher repartió ese tablero (ver
 * `acceptsRun`), y llega por `onRun`. En una repetición no se anota nada: los
 * puntajes que se ven son de otra persona.
 */

/** Qué se abre: el juego de siempre (sin `session`), el tablero del día o una repetición. */
export type PlaySession =
  /** `practice`: el tablero no es de la cuenta. El juego recibe al jugador sin dirección, como a un invitado. */
  { mode: "daily"; daily: DailyInit; practice: boolean } | { mode: "replay"; replay: ReplayInit };

type Toast = { id: number; title: string; body: string };

/** Pasado este tiempo sin terminar de cargar, se ofrece una salida. */
const SLOW_MS = 10_000;

const noopSubscribe = () => () => {};
const readOrigin = () => window.location.origin;
const noOrigin = () => null;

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

export function GamePlayer({
  game,
  session: played,
  heading,
  exitHref = `/games/${game.id}`,
  exitLabel,
  onRun,
  verified = null,
  action,
  aside = false,
  bottomPanel = 0,
  children,
}: {
  game: GameManifest;
  /** Fija mientras el launcher está montado: otro tablero va con otra `key`. */
  session?: PlaySession;
  /** Reemplaza al título del juego en la barra. */
  heading?: string;
  exitHref?: string;
  exitLabel?: string;
  onRun?: (run: RunMessage) => void;
  /** La partida que el contrato confirmó recién: se le avisa al juego, que la había mandado. */
  verified?: VerifiedMessage | null;
  /** Un botón más en la barra. */
  action?: React.ReactNode;
  /** Hay un panel abierto a la derecha: en pantallas anchas el juego se achica para que no lo tape. */
  aside?: boolean;
  /** En un celular el panel va abajo. Con su alto, en píxeles, el juego se achica para quedar entero arriba; en 0, el panel lo tapa. */
  bottomPanel?: number;
  /** Lo que va encima del juego. */
  children?: React.ReactNode;
}) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const { session, profile, profileId, ready } = useAuth();
  const dict = useT();
  const lang = useLang();
  const t = dict.play;
  const formatScore = useCallback((n: number) => n.toLocaleString(dict.locale), [dict.locale]);
  const progress = usePlayerProgress(profileId)[game.id];
  const [score, setScore] = useState<number | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [slow, setSlow] = useState(false);
  // Al salir de esta página Next la guarda escondida, y el juego seguía andando
  // y sonando debajo de la siguiente. Con otra `key` el iframe se va de verdad;
  // si el jugador vuelve, el juego se abre de nuevo.
  const [visit, setVisit] = useState(0);
  useEffect(
    () => () => {
      setVisit((n) => n + 1);
      setLoaded(false);
      setSlow(false);
      setScore(null);
    },
    [],
  );
  const [hintDismissed, setHintDismissed] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  // El SDK del juego ya habló: recién ahí se muestran puntaje y récord.
  const [sdkSeen, setSdkSeen] = useState(false);
  // Cuántos documentos cargó el iframe desde que se asignó el src.
  const frameDoc = useRef(freshFrameDoc());
  // Por dónde se le habla al juego: el mismo camino por el que salió "sgh:init".
  const tell = useRef<((message: VerifiedMessage) => void) | null>(null);
  const external = isExternal(game);
  const blocked = game.embeddable === false;
  // Un build alojado se carga del origen de juegos, si hay uno (ver playEntry),
  // y recibe el idioma de la página (ver playerUrl).
  const src = playerUrl(game, lang);
  const watching = played?.mode === "replay";
  // El origen del hub decide si un build alojado en otro origen puede llevar
  // allow-same-origin. En el servidor no se sabe: perfil más restrictivo.
  const hubOrigin = useSyncExternalStore(noopSubscribe, readOrigin, noOrigin);
  const policy = framePolicy(game, hubOrigin);
  // null en el servidor: el botón de pantalla aparece recién al hidratar.
  const canFullscreen = useSyncExternalStore<boolean | null>(
    noopSubscribe,
    () => Boolean(document.fullscreenEnabled),
    () => null,
  );
  // Modo ampliado (iPhone): el reproductor tapa todo, sin la barra de arriba.
  const [expanded, setExpanded] = useState(false);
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
  const showRotateHint = game.orientation === "landscape" && portraitPhone && !hintDismissed && !blocked && open && !expanded;
  const screen = screenButton({ fullscreenEnabled: canFullscreen, playable: !blocked && open });
  const isExpanded = expanded && screen === "expand";
  // El foco sigue al modo ampliado: al entrar va al botón de salir (el de
  // ampliar queda oculto con la barra) y al salir vuelve al de ampliar.
  const expandRef = useRef<HTMLButtonElement>(null);
  const collapseRef = useRef<HTMLButtonElement>(null);
  const wasExpanded = useRef(false);
  useEffect(() => {
    if (isExpanded) collapseRef.current?.focus();
    else if (wasExpanded.current) expandRef.current?.focus();
    wasExpanded.current = isExpanded;
  }, [isExpanded]);

  // Escape también sale del modo ampliado (si el foco no está adentro del juego).
  useEffect(() => {
    if (!isExpanded) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExpanded(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isExpanded]);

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
    if (!ready || !open || watching || launched.current === game.id) return;
    launched.current = game.id;
    recordLaunch(profileId, game.id);
  }, [ready, open, watching, profileId, game.id]);

  // El src se asigna recién después de hidratar. Si viniera en el HTML del
  // servidor, el iframe podría terminar de cargar antes de que React conecte
  // onLoad y el juego quedaría tapado por la pantalla de carga.
  // El iframe recién existe cuando el aviso de Web3 (si hay) quedó atrás.
  // También espera a saber el origen del hub: el sandbox tiene que estar en su
  // valor final antes de navegar, porque se aplica al cargar el documento.
  useEffect(() => {
    if (!open || !hubOrigin || !frameRef.current) return;
    frameDoc.current = freshFrameDoc();
    tell.current = null;
    frameRef.current.src = src;
  }, [src, open, hubOrigin, visit]);

  useEffect(() => {
    if (loaded || blocked || !open) return;
    const t = setTimeout(() => setSlow(true), SLOW_MS);
    return () => clearTimeout(t);
  }, [loaded, blocked, open]);

  // Referencias vivas para el handler, sin re-suscribir en cada render.
  const address = session?.address ?? null;
  // Al ranking va sólo una cuenta: el jugador inventado del arcade falso no es de nadie.
  const ranked = session && !("demo" in session && session.demo) ? session.address : null;
  const live = useRef({ profileId, name: profile.displayName, address, ranked, played, onRun });
  useEffect(() => {
    live.current = { profileId, name: profile.displayName, address, ranked, played, onRun };
  }, [profileId, profile.displayName, address, ranked, played, onRun]);

  useEffect(() => {
    if (verified) tell.current?.(verified);
  }, [verified]);

  // El récord guardado en el dispositivo, al ranking: una vez por cuenta y juego.
  const synced = useRef<string | null>(null);
  const best = progress?.bestScore ?? 0;
  useEffect(() => {
    if (!ready || !game.sdk || !ranked || best <= 0) return;
    const key = `${ranked}:${game.id}`;
    if (synced.current === key) return;
    synced.current = key;
    void reportScore(game.id, best, ranked, live.current.name);
  }, [ready, game.sdk, game.id, ranked, best]);

  const { messageOrigins } = policy;
  const originsKey = messageOrigins.join(" ");
  useEffect(() => {
    const accepted = originsKey.split(" ");

    // Anota un puntaje: el récord local y, si hay cuenta, el ranking.
    const save = (value: number) => {
      const { profileId: pid, name, ranked, played } = live.current;
      if (played?.mode === "replay" || !recordScore(pid, game.id, value)) return;
      // Con el tablero del día el resultado ya tiene su panel.
      if (!played) toast(t.toastRecord, t.points(formatScore(Math.floor(value))));
      if (ranked) {
        synced.current = `${ranked}:${game.id}`;
        void reportScore(game.id, value, ranked, name);
      }
    };

    const onMessage = (event: MessageEvent) => {
      const frameWindow = frameRef.current?.contentWindow ?? null;
      if (frameWindow === null || event.source !== frameWindow) return;
      const msg = parseHubMessage(event.data, game.id);
      if (!msg) return;
      const decision = frameMessageDecision({
        source: event.source,
        frameWindow,
        origin: event.origin,
        ports: event.ports.length,
        type: msg.type,
        messageOrigins: accepted,
        doc: frameDoc.current,
        // Sin SDK no hay "sgh:init" (nombre y dirección del jugador) ni puntajes.
        sdk: usesHubSdk(game),
      });
      if (!decision.accept) return;
      // Un link del juego (hosted-shim.js): en otra pestaña, sin opener, y
      // sólo si viene de un toque o clic del jugador (la activación del iframe
      // también cuenta para el hub). No es una señal del SDK.
      if (msg.type === "sgh:open") {
        const activation = (navigator as Navigator & { userActivation?: { isActive: boolean } }).userActivation;
        if (activation && !activation.isActive) return;
        window.open(msg.url, "_blank", "noopener,noreferrer");
        return;
      }
      setSdkSeen(true);
      const { profileId: pid, name, address, played, onRun } = live.current;
      const daily = played?.mode === "daily" ? played.daily : null;
      const replay = played?.mode === "replay" ? played.replay : null;

      switch (msg.type) {
        case "sgh:ready": {
          frameDoc.current.readyAnswered = true;
          const practice = played?.mode === "daily" && played.practice;
          const init = hubInit({ player: { name, address: practice ? null : address }, gameId: game.id }, hasVerifiedRuns(game), { daily, replay });
          deliverInit(decision.init, init, frameWindow, event.ports);
          tell.current = (message) => deliverInit(decision.init, message, frameWindow, event.ports);
          break;
        }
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
          if (a && !replay && recordAchievement(pid, game.id, a.id)) toast(t.toastAchievement, a.title);
          break;
        }
        case "sgh:run":
          if (acceptsRun(game, daily, frameDoc.current, msg)) onRun?.(msg);
          break;
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [game, originsKey, toast, t, formatScore]);

  const fullscreen = () => {
    // Con el arcade falso el cartel tiene que verse también en pantalla completa.
    const el = FAKE_ARCADE && played ? rootRef.current : stageRef.current;
    if (!el) return;
    if (document.fullscreenElement) document.exitFullscreen();
    else el.requestFullscreen?.().catch(() => {});
  };

  const restart = () => {
    setScore(null);
    setLoaded(false);
    setSlow(false);
    if (!frameRef.current) return;
    frameDoc.current = freshFrameDoc();
    tell.current = null;
    frameRef.current.src = src;
  };

  return (
    <div
      ref={rootRef}
      data-expanded={isExpanded || undefined}
      className={
        isExpanded
          ? // Todo el viewport y nada más: el escenario queda adentro de las
            // zonas seguras (viewport-fit=cover en el layout).
            "fixed inset-0 z-40 flex flex-col bg-black pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pt-[env(safe-area-inset-top)]"
          : "flex h-dvh flex-col bg-black"
      }
    >
      <header hidden={isExpanded} className="flex h-12 items-center gap-2 bg-surface px-2 sm:gap-3 sm:px-3">
        <Link href={exitHref} aria-label={exitLabel ?? t.exit(game.title)} className="btn btn-ghost btn-sm shrink-0 px-2">
          <ToolIcon>
            <path d="M15 5l-7 7 7 7" />
          </ToolIcon>
          <span className="hidden sm:inline">{t.exitShort}</span>
        </Link>
        <p className="min-w-0 truncate text-[0.9375rem] font-semibold">{heading ?? game.title}</p>
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          {action}
          {/* El tablero del día y las repeticiones tienen su propio recorrido. En un celular guarda además reiniciar, pestaña y reportar. */}
          {!played && <NextGames game={game} tabHref={external && !blocked && open ? src : null} onRestart={!blocked && open ? restart : null} />}
          {game.sdk && sdkSeen && !watching && (
            <dl className="mr-1 flex items-center gap-4 text-xs">
              <div className="flex items-baseline gap-1.5">
                <dt className="text-faint">{t.score}</dt>
                <dd className="score text-sm">{score === null ? "-" : formatScore(score)}</dd>
              </div>
              {/* El récord es el del juego de siempre: con el tablero del día no dice nada. */}
              {!played && (
                <div className="flex items-baseline gap-1.5 max-sm:hidden">
                  <dt className="text-faint">{t.record}</dt>
                  <dd className="score text-sm text-accent">{formatScore(progress?.bestScore ?? 0)}</dd>
                </div>
              )}
            </dl>
          )}
          {!blocked && open && (
            <ToolButton onClick={restart} label={t.restart} className={played ? "" : "max-sm:hidden"}>
              <path d="M20 12a8 8 0 1 1-2.34-5.66" />
              <path d="M20 4v5h-5" />
            </ToolButton>
          )}
          {external && !blocked && open && (
            <a href={src} target="_blank" rel="noreferrer" aria-label={t.newTabLabel} title={t.newTabHint} className={`btn btn-ghost btn-sm px-2 lg:px-3 ${played ? "" : "max-sm:hidden"}`}>
              <ToolIcon>
                <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
              </ToolIcon>
              <span className="hidden lg:inline">{t.newTab}</span>
            </a>
          )}
          {/* En otra pestaña: un toque sin querer no saca al jugador de la partida. */}
          <Link
            href={`/legal/takedown?juego=${encodeURIComponent(game.id)}`}
            target="_blank"
            rel="noreferrer"
            aria-label={t.reportLabel}
            title={t.reportLabel}
            className={`btn btn-ghost btn-sm px-2 lg:px-3 ${played ? "" : "max-sm:hidden"}`}
          >
            <ToolIcon>
              <path d="M5 21V4M5 4h11l-2 4 2 4H5" />
            </ToolIcon>
            <span className="hidden lg:inline">{t.report}</span>
          </Link>
          {/* iPhone no permite fullscreen fuera de <video>: ahí va el modo ampliado. */}
          {screen === "fullscreen" && (
            <ToolButton onClick={fullscreen} label={t.fullscreen}>
              <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
            </ToolButton>
          )}
          {screen === "expand" && (
            <ToolButton ref={expandRef} onClick={() => setExpanded(true)} label={t.expand}>
              <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
            </ToolButton>
          )}
        </div>
      </header>

      {played && <SimulatedNotice />}

      {showRotateHint && (
        <div className="flex items-center gap-3 bg-surface-2 px-4 py-2 text-sm">
          <p className="flex-1 text-muted">{t.rotate}</p>
          <button type="button" onClick={() => setHintDismissed(true)} className="btn btn-secondary btn-sm shrink-0">
            {t.gotIt}
          </button>
        </div>
      )}

      <div ref={stageRef} className="relative flex-1 bg-black">
        {isExpanded && (
          <button
            ref={collapseRef}
            type="button"
            onClick={() => setExpanded(false)}
            aria-label={t.collapse}
            title={t.collapse}
            className="absolute right-2 top-2 z-20 grid h-10 w-10 place-items-center rounded-full border border-white/25 bg-black/60 text-white opacity-70 backdrop-blur-sm transition-opacity hover:opacity-100 focus-visible:opacity-100"
          >
            <ToolIcon>
              <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
            </ToolIcon>
          </button>
        )}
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
                <RealMoneyNotice game={game} t={dict} className="mt-4" />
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
                <a href={src} target="_blank" rel="noreferrer" className="btn btn-primary btn-lg btn-block mt-5">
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
                          <a href={src} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm mt-3">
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
              key={visit}
              ref={frameRef}
              title={game.title}
              onLoad={() => {
                // El primer load es el del iframe vacío, antes de asignar el src.
                if (!frameRef.current?.getAttribute("src")) return;
                frameDoc.current.loads += 1;
                setLoaded(true);
                // Los juegos de teclado responden sin que haya que hacer clic primero.
                frameRef.current?.focus();
              }}
              sandbox={policy.sandbox}
              allow={policy.allow}
              referrerPolicy="strict-origin-when-cross-origin"
              style={{ "--panel": `${bottomPanel}px` } as React.CSSProperties}
              className={`absolute inset-0 h-full w-full border-0 max-sm:h-[calc(100%-var(--panel))] ${aside ? "sm:w-[calc(100%-23rem)]" : ""} transition-opacity ${loaded ? "opacity-100" : "opacity-0"}`}
            />
          </>
        )}
        {children}
        {/* Con el panel abierto, los avisos van arriba y sobre el juego: no tapan ni los botones del panel ni el resultado. */}
        <div
          aria-live="polite"
          className={`pointer-events-none absolute inset-x-4 z-50 flex flex-col items-end gap-2 ${aside ? "top-4 sm:right-[24rem]" : "bottom-4"}`}
        >
          {toasts.map((item) => (
            <div key={item.id} className="animate-toast rounded-(--radius-screen) border border-line bg-surface-2 px-4 py-3">
              <p className="text-[0.8125rem] text-muted">{item.title}</p>
              <p className="font-medium">{item.body}</p>
            </div>
          ))}
        </div>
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

function ToolButton({
  onClick,
  label,
  children,
  className = "",
  ref,
}: {
  onClick: () => void;
  label: string;
  className?: string;
  children: React.ReactNode;
  ref?: React.Ref<HTMLButtonElement>;
}) {
  return (
    <button ref={ref} type="button" onClick={onClick} aria-label={label} title={label} className={`btn btn-ghost btn-sm px-2 lg:px-3 ${className}`}>
      <ToolIcon>{children}</ToolIcon>
      <span className="hidden lg:inline">{label}</span>
    </button>
  );
}
