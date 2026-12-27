"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ConnectButton } from "@/components/auth/ConnectButton";
import { useAuth } from "@/components/auth/AuthProvider";
import { useLang, useT } from "@/components/i18n/I18nProvider";
import { Link } from "@/components/i18n/Link";
import { GamePlayer } from "@/components/play/GamePlayer";
import { closesAt, dayOf } from "@/lib/daily/days";
import { dailyGame } from "@/lib/daily/game";
import { replayRun } from "@/lib/daily/moves";
import { saveRun, useStoredRuns } from "@/lib/daily/runs";
import { localize } from "@/lib/games/i18n";
import type { RunMessage } from "@/lib/hub-protocol";
import { getArcade } from "@/lib/stellar/arcade";
import { DailyOff } from "./DailyOff";
import { Spinner } from "./icons";
import { errorCode } from "./useDaily";
import { Message, VerifyPanel } from "./VerifyPanel";

/** El tablero que repartió el hub. Sin `player` es una práctica: no se puede verificar. */
type Deal = { player: string | null; day: number; seed: string; arcade: string; rules: string };

const PRACTICE = "practica";

function randomSeed() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * El launcher del Desafío diario. Reparte el tablero de la cuenta, abre el
 * juego con él, recibe la partida, la vuelve a jugar acá y, si es legal, la
 * guarda y ofrece verificarla.
 */
export function DailyPlayer() {
  const lang = useLang();
  const dict = useT();
  const t = dict.daily;
  const { session, ready } = useAuth();
  const [practicing, setPracticing] = useState(false);
  const game = useMemo(() => (dailyGame ? localize(dailyGame, lang) : null), [lang]);

  // Quién juega: una cuenta, una práctica, o todavía no se sabe.
  const who = !ready ? null : (session?.address ?? (practicing ? PRACTICE : null));
  const [attempt, setAttempt] = useState(0);
  const key = who && `${who}|${attempt}`;
  const [dealt, setDealt] = useState<{ key: string; deal: Deal | null } | null>(null);
  const [opening, setOpening] = useState(false);

  useEffect(() => {
    if (!key || !who || !dailyGame) return;
    const { id } = dailyGame;
    let stale = false;
    (async (): Promise<Deal> => {
      if (who === PRACTICE) return { player: null, day: dayOf(Date.now()), seed: randomSeed(), arcade: "", rules: "" };
      const arcade = await getArcade();
      const rules = arcade?.rulesOf(id);
      if (!arcade || !rules) throw new Error("sin contrato");
      const day = await arcade.day();
      let seed = await arcade.boardSeed(rules, day, who);
      if (!seed) {
        if (!stale) setOpening(true);
        await arcade.openDay();
        // La semilla que devuelve la simulación de open_day no es la definitiva: se lee ahora.
        seed = await arcade.boardSeed(rules, day, who);
      }
      if (!seed) throw new Error("el día no se abrió");
      return { player: who, day, seed, arcade: arcade.id, rules };
    })()
      .then((deal) => !stale && setDealt({ key, deal }))
      .catch((e) => {
        errorCode(e);
        if (!stale) setDealt({ key, deal: null });
      })
      .finally(() => !stale && setOpening(false));
    return () => {
      stale = true;
    };
  }, [key, who]);

  if (!game) {
    return (
      <Screen>
        <DailyOff />
      </Screen>
    );
  }
  if (ready && !who) {
    return (
      <Screen>
        <h1 className="heading text-xl">{t.guestTitle}</h1>
        <p className="mt-2 text-sm text-muted">{t.guestBody}</p>
        <p className="mt-2 text-sm text-muted">{t.guestPractice}</p>
        <div className="mt-5 flex flex-col gap-2 *:w-full">
          <ConnectButton primary />
          <button type="button" onClick={() => setPracticing(true)} className="btn btn-secondary btn-lg">
            {t.practice}
          </button>
        </div>
      </Screen>
    );
  }
  const deal = dealt && dealt.key === key ? dealt.deal : undefined;
  if (deal === null) {
    return (
      <Screen>
        <h1 className="heading text-xl">{t.dealFailed}</h1>
        <p className="mt-2 text-sm text-muted">{t.errors.network.body}</p>
        <button type="button" onClick={() => setAttempt((n) => n + 1)} className="btn btn-primary btn-lg btn-block mt-5">
          {t.retry}
        </button>
      </Screen>
    );
  }
  if (!deal) {
    return (
      <Screen>
        <div role="status" className="text-center">
          <Spinner />
          <h1 className="heading mt-4 text-base">{opening ? t.opening : t.dealing}</h1>
          {opening && <p className="mt-2 text-sm text-muted">{t.openingBody}</p>}
        </div>
      </Screen>
    );
  }
  // key: otro tablero es otra partida, y el juego arranca de cero.
  return <DealtGame key={deal.seed} game={game} deal={deal} onNewBoard={() => setAttempt((n) => n + 1)} />;
}

function DealtGame({ game, deal, onNewBoard }: { game: NonNullable<typeof dailyGame>; deal: Deal; onNewBoard: () => void }) {
  const dict = useT();
  const t = dict.daily;
  const [round, setRound] = useState(0);
  // La última partida terminada en esta visita: guardada, de práctica o no válida.
  const [finished, setFinished] = useState<{ id: string } | "practice" | "illegal" | null>(null);
  const [open, setOpen] = useState(false);
  const stored = useStoredRuns();
  const run = finished && typeof finished === "object" ? stored.find((r) => r.id === finished.id) : undefined;
  const panel = useRef<HTMLElement>(null);

  const daily = useMemo(() => ({ day: deal.day, seed: deal.seed, closesAt: closesAt(deal.day) }), [deal]);

  const onRun = useCallback(
    (message: RunMessage) => {
      // El puntaje del mensaje no se usa: vale el de volver a jugarla.
      const played = replayRun(deal.seed, message.moves, message.count);
      if (!played) setFinished("illegal");
      else if (!deal.player) setFinished("practice");
      else {
        const saved = saveRun({
          gameId: game.id,
          arcade: deal.arcade,
          rules: deal.rules,
          day: deal.day,
          player: deal.player,
          seed: deal.seed,
          moves: message.moves,
          count: message.count,
          score: played.score,
          over: played.over,
          savedAt: Date.now(),
        });
        setFinished({ id: saved.id });
      }
      setOpen(true);
    },
    [deal, game.id],
  );

  // El foco estaba adentro del juego: pasa al resultado, que apareció recién.
  useEffect(() => {
    if (open) panel.current?.focus({ preventScroll: true });
  }, [open, finished]);

  const again = () => {
    setFinished(null);
    setOpen(false);
    setRound((n) => n + 1);
  };

  return (
    <GamePlayer
      key={round}
      game={game}
      session={{ mode: "daily", daily }}
      heading={deal.player ? t.name : `${t.name} · ${t.practiceTag}`}
      exitHref="/desafio"
      exitLabel={t.exit}
      onRun={onRun}
      action={
        finished && !open ? (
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
          onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
          className="absolute inset-x-0 bottom-0 z-10 max-h-full overflow-y-auto rounded-t-(--radius-panel) border-t border-line bg-surface p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:inset-y-0 sm:left-auto sm:w-[23rem] sm:rounded-none sm:border-l sm:border-t-0 sm:p-6"
        >
          {run ? (
            <VerifyPanel key={run.id} run={run} onPlayAgain={again} onNewBoard={onNewBoard} />
          ) : finished === "practice" ? (
            <>
              <Message title={t.practiceTitle} body={t.practiceBody} />
              <div className="mt-4 flex flex-col gap-2 *:w-full">
                <ConnectButton primary />
                <button type="button" onClick={again} className="btn btn-secondary btn-lg">
                  {t.playAgain}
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
          <button type="button" onClick={() => setOpen(false)} className="btn btn-ghost btn-block mt-3">
            {run && run.state !== "verified" ? t.hide : dict.common.close}
          </button>
        </section>
      )}
    </GamePlayer>
  );
}

/** Una pantalla del launcher antes de que haya juego: un recuadro en el centro y la salida arriba. */
export function Screen({ children }: { children: React.ReactNode }) {
  const t = useT().daily;
  return (
    <div className="flex min-h-dvh flex-col bg-black">
      <header className="flex h-12 items-center bg-surface px-2 sm:px-3">
        <Link href="/desafio" className="btn btn-ghost btn-sm px-2">
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 5l-7 7 7 7" />
          </svg>
          {t.name}
        </Link>
      </header>
      <main className="grid flex-1 place-items-center p-4">
        <div className="w-full max-w-md rounded-(--radius-panel) bg-surface p-6">{children}</div>
      </main>
    </div>
  );
}
