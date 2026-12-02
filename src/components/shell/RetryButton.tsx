"use client";

import { useT } from "@/components/i18n/I18nProvider";

/** Recarga la página actual: es la forma de probar la red de nuevo. */
export function RetryButton() {
  const t = useT();
  return (
    <button type="button" onClick={() => window.location.reload()} className="btn btn-primary">
      {t.common.retry}
    </button>
  );
}
