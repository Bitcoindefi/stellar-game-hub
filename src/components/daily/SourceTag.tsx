"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { CheckIcon } from "./icons";

/** De dónde sale un puntaje: lo calculó un contrato, o lo dijo el navegador del jugador. */
export function SourceTag({ verified }: { verified: boolean }) {
  const t = useT().daily;
  return (
    <span className={`inline-flex items-center gap-1.5 text-[0.8125rem] ${verified ? "text-ok" : "text-muted"}`}>
      {verified && <CheckIcon size={14} />}
      {verified ? t.verifiedTag : t.reportedTag}
    </span>
  );
}
