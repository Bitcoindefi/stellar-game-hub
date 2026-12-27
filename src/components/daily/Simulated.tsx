"use client";

import { useAuth } from "@/components/auth/AuthProvider";
import { useT } from "@/components/i18n/I18nProvider";
import { FAKE_ARCADE } from "@/lib/stellar/arcade";

/**
 * El cartel del arcade falso. Con él prendido nada de lo que se ve salió de un
 * contrato, y tiene que quedar dicho en todo momento: va fijo en cada pantalla.
 * En producción no existe.
 */
export function SimulatedNotice({ className = "" }: { className?: string }) {
  const t = useT().daily;
  if (!FAKE_ARCADE) return null;
  return (
    <p role="note" data-simulated className={`bg-text px-4 py-1.5 text-center text-[0.8125rem] font-medium leading-snug text-bg ${className}`}>
      {t.simulated}
    </p>
  );
}

/** Entra con un jugador inventado, para ver el recorrido entero sin crear una cuenta. Sólo con el arcade falso. */
export function DemoPlayer() {
  const { startDemo } = useAuth();
  const t = useT().daily;
  if (!startDemo) return null;
  return (
    <div>
      <button type="button" onClick={startDemo} className="btn btn-primary btn-lg btn-block">
        {t.demoPlay}
      </button>
      <p className="mt-2 text-[0.8125rem] text-muted">{t.demoHint}</p>
    </div>
  );
}
