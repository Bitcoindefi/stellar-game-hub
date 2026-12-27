"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { Link } from "@/components/i18n/Link";

/** Sin contratos desplegados (arcade.testnet.json en null) el Desafío diario está apagado, y se dice. */
export function DailyOff() {
  const t = useT().daily;
  return (
    <>
      <h2 className="heading text-xl">{t.offTitle}</h2>
      <p className="mt-2 max-w-[60ch] text-muted">{t.offBody}</p>
      <Link href="/" className="btn btn-secondary mt-5">
        {t.offLink}
      </Link>
    </>
  );
}
