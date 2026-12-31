"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ConnectButton } from "@/components/auth/ConnectButton";
import { useAuth } from "@/components/auth/AuthProvider";
import { useLang, useT } from "@/components/i18n/I18nProvider";
import { Link } from "@/components/i18n/Link";
import { GamePlayer } from "@/components/play/GamePlayer";
import type { Board } from "@/lib/daily/board";
import { closesAt, dayOf } from "@/lib/daily/days";
import { dailyHref } from "@/lib/daily/game";
import { rateLimit } from "@/lib/daily/limit";
import { replayRun } from "@/lib/daily/moves";
import { saveRun, useStoredRuns } from "@/lib/daily/runs";
import { localize } from "@/lib/games/i18n";
import type { GameManifest } from "@/lib/games/types";
import type { RunMessage } from "@/lib/hub-protocol";
import { FAKE_ARCADE } from "@/lib/stellar/arcade";
import { useDailyGame } from "./DailyGame";
import { DailyOff } from "./DailyOff";
import { Spinner } from "./icons";
import { DemoPlayer, SimulatedNotice } from "./Simulated";
import { useBoard } from "./useDaily";
import { Message, VerifyPanel } from "./VerifyPanel";

function randomSeed() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Cuántas partidas se le aceptan al juego: cinco seguidas y después tres por minuto, en toda la visita. */
const runAllowed = rateLimit(5, 20_000);

/**
 * El launcher del Desafío diario. Reparte el tablero de la cuenta, abre el
 * juego con él, recibe la partida, la vuelve a jugar acá y, si es legal, la
 * guarda y ofrece verificarla.
 *
 * Un invitado puede practicar, y una cuenta también mientras se abre el día. Una
 * práctica usa un tablero al azar que no es de nadie: no se puede verificar.
 */
export function DailyPlayer() {
  const lang = useLang();
  const t = useT().daily;
  const { session, ready } = useAuth();
  const address = session?.address ?? null;
  // Quién está practicando: una cuenta, "guest" o nadie. Al entrar con una cuenta, la práctica de invitado termina.
  const [practicing, setPracticing] = useState<string | null>(null);
  const [practiceBoard, setPracticeBoard] = useState({ seed: "", day: 0 });
  const daily = useDailyGame();
  const game = useMemo(() => (daily ? localize(daily, lang) : null), [daily, lang]);
  const { board, step, code, deal } = useBoard(address);

  const practice = useCallback(() => {
    setPracticeBoard({ seed: randomSeed(), day: dayOf(Date.now()) });
    setPracticing(address ?? "guest");
  }, [address]);

  // Con ?practica, un invitado que ya eligió probar sin cuenta entra derecho a jugar.
  useEffect(() => {
    if (!ready || address || !new URLSearchParams(window.location.search).has("practica")) return;
    const timer = setTimeout(practice, 0);
    return () => clearTimeout(timer);
  }, [ready, address, practice]);

  if (!game) {
    return (
      <Screen>
        <DailyOff />
      </Screen>
    );
  }
  if (practicing !== null && practicing === (address ?? "guest")) {
    return (
      <DealtGame
        key={practiceBoard.seed}
        game={game}
        seed={practiceBoard.seed}
        day={practiceBoard.day}
        board={null}
        myBoard={address ? { ready: board !== null, play: () => setPracticing(null) } : null}
      />
    );
  }
  if (ready && !address) {
    return (
      <Screen>
        <h1 className="heading text-xl">{t.guestTitle}</h1>
        <p className="mt-2 text-sm text-muted">{t.guestBody}</p>
        <p className="mt-2 text-sm text-muted">{t.guestPractice}</p>
        <div className="mt-5 flex flex-col gap-2">
          <SignIn />
          <button type="button" onClick={practice} className="btn btn-secondary btn-lg">
            {t.practice}
          </button>
        </div>
      </Screen>
    );
  }
  // key: otro tablero es otra partida, y el juego arranca de cero.
  if (board) return <DealtGame key={board.seed} game={game} seed={board.seed} day={board.day} board={board} myBoard={null} onNewBoard={() => deal()} />;

  if (step === "error") {
    // Nadie paga por abrir el día: con una wallet, el jugador puede hacerlo él.
    const byWallet = code === "nobody_pays" && session !== null && session.kind !== "passkey";
    const message = byWallet ? { title: t.openTitle, body: t.openBody } : code === "network" || code === null ? { title: t.dealFailed, body: t.errors.network.body } : t.errors[code];
    return (
      <Screen>
        <div role="alert">
          <h1 className="heading text-xl">{message.title}</h1>
          <p className="mt-2 text-sm text-muted">{message.body}</p>
        </div>
        <div className="mt-5 flex flex-col gap-2">
          <button type="button" onClick={() => deal(byWallet ? session : undefined)} className="btn btn-primary btn-lg">
            {byWallet ? t.openWithWallet : t.retry}
          </button>
          <button type="button" onClick={practice} className="btn btn-secondary btn-lg">
            {t.practiceMeanwhile}
          </button>
        </div>
      </Screen>
    );
  }
  return (
    <Screen>
      <div role="status" className="text-center">
        <Spinner />
        <h1 className="heading mt-4 text-base">{step === "opening" ? t.opening : t.dealing}</h1>
        {step === "opening" && <p className="mt-2 text-sm text-muted">{t.openingBody}</p>}
      </div>
      {step === "opening" && (
        <button type="button" onClick={practice} className="btn btn-secondary btn-lg btn-block mt-5">
          {t.practiceMeanwhile}
        </button>
      )}
    </Screen>
  );
}

function keep(board: Board, gameId: string, { moves, count }: RunMessage, { score, over }: { score: number; over: boolean }) {
  return saveRun({ ...board, gameId, moves, count, score, over, savedAt: Date.now() });
}

/** Entrar desde el desafío. Con el arcade falso no hace falta una cuenta de verdad: crearla mandaría una transacción. */
function SignIn() {
  return FAKE_ARCADE ? <DemoPlayer /> : <ConnectButton primary block />;
}

function DealtGame({
  game,
  seed,
  day,
  board,
  myBoard,
  onNewBoard,
}: {
  game: GameManifest;
  seed: string;
  day: number;
  /** null en una práctica. */
  board: Board | null;
  /** En la práctica de una cuenta: si su tablero ya está, y cómo pasar a jugarlo. */
  myBoard: { ready: boolean; play: () => void } | null;
  onNewBoard?: () => void;
}) {
  const dict = useT();
  const t = dict.daily;
  const [round, setRound] = useState(0);
  // La última partida terminada en esta visita: guardada, de práctica o no válida.
  const [finished, setFinished] = useState<{ id: string } | "practice" | "illegal" | null>(null);
  const [open, setOpen] = useState(false);
  const stored = useStoredRuns();
  const run = finished && typeof finished === "object" ? stored.find((r) => r.id === finished.id) : undefined;
  const panel = useRef<HTMLElement>(null);
  const confirmed = run?.state === "verified" ? (run.receipt?.score ?? run.score) : null;
  const count = run?.count ?? 0;
  const verified = useMemo(() => (confirmed === null ? null : { type: "sgh:verified" as const, day, count, score: confirmed, ...(FAKE_ARCADE ? { simulated: true as const } : {}) }), [confirmed, count, day]);
  // Hay una firma o un envío en curso: el panel no cambia de partida hasta que termine.
  const busy = useRef(false);
  const onBusy = useCallback((value: boolean) => {
    busy.current = value;
  }, []);
  // El alto del panel de una partida ya verificada, para que en un celular no tape el sello del juego.
  const [panelHeight, setPanelHeight] = useState(0);
  const showsStamp = open && confirmed !== null;
  useEffect(() => {
    if (!showsStamp || !panel.current) return;
    const observer = new ResizeObserver(([entry]) => setPanelHeight(Math.ceil(entry.borderBoxSize[0].blockSize)));
    observer.observe(panel.current, { box: "border-box" });
    return () => observer.disconnect();
  }, [showsStamp]);

  const session = useMemo(() => ({ mode: "daily" as const, daily: { day, seed, closesAt: closesAt(day) }, practice: board === null }), [day, seed, board]);

  const onRun = useCallback(
    (message: RunMessage) => {
      if (!runAllowed()) return;
      // El puntaje del mensaje no se usa: vale el de volver a jugarla.
      const played = replayRun(game.id, seed, message.moves, message.count);
      if (busy.current) {
        // Se guarda, porque una partida terminada no se pierde, pero no se mete en el medio de una firma.
        if (played && board) keep(board, game.id, message, played);
        return;
      }
      if (!played) setFinished("illegal");
      else if (!board) setFinished("practice");
      else {
        setFinished({ id: keep(board, game.id, message, played).id });
      }
      setOpen(true);
    },
    [board, seed, game.id],
  );

  // El foco estaba adentro del juego: pasa al resultado, que apareció recién.
  useEffect(() => {
    if (open) panel.current?.focus({ preventScroll: true });
  }, [open, finished]);

  const close = () => {
    setOpen(false);
    panel.current?.parentElement?.querySelector("iframe")?.focus();
  };
  const again = () => {
    setFinished(null);
    setOpen(false);
    setRound((n) => n + 1);
  };

  return (
    <GamePlayer
      key={round}
      game={game}
      session={session}
      heading={[game.title, board ? t.name : t.practiceTag].join(" · ")}
      exitHref={dailyHref(game.id)}
      exitLabel={t.exit}
      onRun={onRun}
      verified={verified}
      aside={Boolean(finished) && open}
      bottomPanel={showsStamp ? panelHeight : 0}
      action={
        myBoard?.ready && !open ? (
          <button type="button" onClick={myBoard.play} className="btn btn-primary btn-sm">
            {t.playMine}
          </button>
        ) : finished && !open ? (
          <button type="button" onClick={() => setOpen(true)} className="btn btn-secondary btn-sm">
            {t.showPanel}
          </button>
        ) : null
      }
    >
      {/* Se esconde, no se desmonta: una firma a medio pedir sigue su curso. */}
      {finished && (
        <section
          ref={panel}
          tabIndex={-1}
          hidden={!open}
          style={{ outline: "none" }}
          aria-label={t.panelLabel}
          onKeyDown={(e) => e.key === "Escape" && close()}
          className="absolute inset-x-0 bottom-0 z-10 max-h-full overflow-y-auto rounded-t-(--radius-panel) border-t border-line bg-surface p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:inset-y-0 sm:left-auto sm:w-[23rem] sm:rounded-none sm:border-l sm:border-t-0 sm:p-6"
        >
          {run ? (
            <VerifyPanel key={run.id} run={run} onPlayAgain={again} onNewBoard={onNewBoard} onBusy={onBusy} />
          ) : finished === "practice" ? (
            <>
              <Message title={t.practiceTitle} body={!myBoard ? t.practiceBody : myBoard.ready ? t.practiceBodyReady : t.practiceBodyOpening} />
              <div className="mt-4 flex flex-col gap-2">
                {!myBoard ? (
                  <SignIn />
                ) : (
                  <button type="button" onClick={myBoard.play} className="btn btn-primary btn-lg">
                    {t.playMine}
                  </button>
                )}
                <button type="button" onClick={again} className="btn btn-secondary btn-lg">
                  {t.practiceAgain}
                </button>
              </div>
            </>
          ) : (
            <>
              <Message title={t.illegalTitle} body={t.illegalBody} tone="danger" />
              <button type="button" onClick={again} className="btn btn-primary btn-lg btn-block mt-4">
                {t.playAgain}
              </button>
            </>
          )}
          <button type="button" onClick={close} className="btn btn-ghost btn-block mt-3">
            {run?.state === "saved" ? t.hide : dict.common.close}
          </button>
        </section>
      )}
    </GamePlayer>
  );
}

/** Una pantalla del launcher antes de que haya juego: un recuadro en el centro y la salida arriba. */
export function Screen({ children }: { children: React.ReactNode }) {
  const t = useT().daily;
  const game = useDailyGame();
  return (
    <div className="flex min-h-dvh flex-col bg-black">
      <header className="flex h-12 items-center bg-surface px-2 sm:px-3">
        <Link href={game ? dailyHref(game.id) : "/desafio"} className="btn btn-ghost btn-sm px-2">
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 5l-7 7 7 7" />
          </svg>
          {t.name}
        </Link>
      </header>
      <SimulatedNotice />
      <main className="grid flex-1 place-items-center p-4">
        <div className="w-full max-w-md rounded-(--radius-panel) bg-surface p-6">{children}</div>
      </main>
    </div>
  );
}
