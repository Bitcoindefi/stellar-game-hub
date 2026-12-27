"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { FAKE_ARCADE } from "@/lib/stellar/arcade";
import { CheckIcon } from "./icons";

/** De dónde sale un puntaje: lo calculó un contrato, o lo dijo el navegador del jugador. */
export function SourceTag({ verified }: { verified: boolean }) {
  const t = useT().daily;
  // Con el arcade falso no hay contrato: no se le presta la palabra "verificado".
  if (verified && FAKE_ARCADE) return <span className="text-[0.8125rem] text-muted">{t.simulatedTag}</span>;
  return (
    <span className={`inline-flex items-center gap-1.5 text-[0.8125rem] ${verified ? "text-ok" : "text-muted"}`}>
      {verified && <CheckIcon size={14} />}
      {verified ? t.verifiedTag : t.reportedTag}
    </span>
  );
}
