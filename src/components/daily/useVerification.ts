"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Session } from "@/components/auth/AuthProvider";
import { dailyGame } from "@/lib/daily/game";
import { rememberProfile } from "@/lib/daily/profile-cache";
import { sendExpired, updateRun, type StoredRun } from "@/lib/daily/runs";
import { fundWithFriendbot } from "@/lib/stellar/account";
import { ArcadeError, FAKE_ARCADE, getArcade, type Arcade, type ArcadeErrorCode, type Prepared, type Receipt } from "@/lib/stellar/arcade";
import { errorCode } from "./useDaily";

export type VerifyState =
  /** Simulando el envío: todavía no se pide nada. */
  | { step: "preparing" }
  | { step: "ready" }
  | { step: "funding" }
  | { step: "signing" }
  | { step: "replaying" }
  /** Buscando una partida que había salido antes. */
  | { step: "settling" }
  | { step: "verified"; receipt: Receipt }
  | { step: "error"; code: ArcadeErrorCode };

/** Una simulación más vieja que esto se rehace antes de firmar: la transacción de una wallet vence a los cinco minutos. */
const FRESH_MS = 200_000;

async function arcadeFor(run: StoredRun): Promise<Arcade> {
  const arcade = await getArcade();
  if (!arcade || arcade.id !== run.arcade) throw new ArcadeError("failed", "la partida es de otro contrato");
  return arcade;
}

/**
 * Los pasos de una verificación, de una partida ya guardada. Se prepara sola al
 * montarse, así el toque del jugador lleva directo a la firma. Se monta con
 * `key={run.id}`: cada partida arranca de cero.
 */
export function useVerification(run: StoredRun, session: Session | null) {
  const [state, setState] = useState<VerifyState>(() =>
    run.receipt ? { step: "verified", receipt: run.receipt } : { step: run.state === "sent" ? "settling" : "preparing" },
  );
  const prepared = useRef<{ value: Promise<Prepared>; at: number } | null>(null);
  const mounted = useRef(true);
  const busy = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const show = useCallback((next: VerifyState) => mounted.current && setState(next), []);

  const signer = session?.address === run.player ? session : null;

  const prepare = useCallback(() => {
    if (!signer) return null;
    const value = arcadeFor(run).then((arcade) => arcade.prepare(signer, run));
    prepared.current = { value, at: Date.now() };
    return value;
  }, [run, signer]);

  const succeed = useCallback(
    (receipt: Receipt) => {
      updateRun(run.id, { state: "verified", hash: receipt.hash, receipt });
      show({ step: "verified", receipt });
      // La racha de la portada es la del juego principal, y sale de acá: se relee el perfil ya actualizado.
      if (run.gameId !== dailyGame?.id) return;
      arcadeFor(run)
        .then((arcade) => arcade.profile(run.rules, run.player))
        .then((profile) => rememberProfile(run.player, profile))
        .catch(() => {});
    },
    [run, show],
  );

  const ready = useCallback(async () => {
    show({ step: "preparing" });
    try {
      await prepare();
      show({ step: "ready" });
    } catch (e) {
      show({ step: "error", code: errorCode(e) });
    }
  }, [prepare, show]);

  const settle = useCallback(async () => {
    show({ step: "settling" });
    try {
      const expired = sendExpired(run, Date.now());
      const settled = await (await arcadeFor(run)).settle(run.player, run, { hash: run.hash, wait: !expired });
      if (settled.state === "verified") return succeed(settled.receipt);
      // Falló, o venció sin haber entrado nunca: vuelve a estar para verificar.
      if (settled.state === "rejected" || (settled.state === "missing" && expired)) updateRun(run.id, { state: "saved", hash: null, sentAt: null });
      if (settled.state === "missing" && expired) return ready();
      show({ step: "error", code: settled.state === "rejected" ? "failed" : "unconfirmed" });
    } catch (e) {
      show({ step: "error", code: errorCode(e) });
    }
  }, [ready, run, show, succeed]);

  const address = signer?.address ?? null;
  useEffect(() => {
    if (run.receipt || !address) return;
    // Fuera del efecto: los dos cambian el estado apenas arrancan.
    const timer = setTimeout(() => void (run.state === "sent" ? settle() : ready()), 0);
    return () => clearTimeout(timer);
    // Sólo al montarse o al cambiar de cuenta: lo que sigue lo decide el jugador.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [address]);

  const verify = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    // Algunas wallets firman en un cuadro de la página, que en pantalla completa no se ve.
    if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
    let sent: string | null = null;
    try {
      const current = prepared.current;
      const value = current && Date.now() - current.at < FRESH_MS ? current.value : prepare();
      if (!value) throw new ArcadeError("session");
      show({ step: "signing" });
      const receipt = await (
        await value
      ).send((stage) => {
        show({ step: stage.stage });
        if (stage.stage === "replaying" && stage.hash) {
          sent = stage.hash;
          updateRun(run.id, { state: "sent", hash: stage.hash, sentAt: Date.now() });
        }
      });
      succeed(receipt);
    } catch (e) {
      const code = errorCode(e);
      // Si no se sabe qué pasó queda como enviada, para buscarla después.
      if (sent && code !== "unconfirmed" && code !== "network") updateRun(run.id, { state: "saved", hash: null, sentAt: null });
      prepared.current = null;
      show({ step: "error", code });
    } finally {
      busy.current = false;
    }
  }, [prepare, run.id, show, succeed]);

  /** Activa con Friendbot una cuenta que no existe todavía en testnet, y sigue. */
  const fund = useCallback(async () => {
    show({ step: "funding" });
    try {
      if (!FAKE_ARCADE) await fundWithFriendbot(run.player);
      await ready();
    } catch (e) {
      console.info(e);
      show({ step: "error", code: "network" });
    }
  }, [ready, run.player, show]);

  return { state, signer, verify, retry: run.state === "sent" ? settle : ready, settle, fund };
}
