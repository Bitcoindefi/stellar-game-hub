"use client";

import { useEffect } from "react";
import { ANALYTICS_SRC, measures, visitToSend } from "@/lib/analytics";

type Queue = { va?: (...args: unknown[]) => void; vaq?: unknown[][] };

/** Carga el contador de visitas de Vercel, que también ve los cambios de página sin recarga. Ver lib/analytics.ts. */
export function Analytics() {
  useEffect(() => {
    if (!measures(window.location.hostname) || document.querySelector(`script[src="${ANALYTICS_SRC}"]`)) return;
    const queue = window as unknown as Queue;
    queue.va ??= (...args) => {
      (queue.vaq ??= []).push(args);
    };
    queue.va("beforeSend", (visit: { type: string; url: string }) => visitToSend(visit, navigator));
    const script = document.createElement("script");
    script.src = ANALYTICS_SRC;
    script.defer = true;
    document.head.append(script);
  }, []);
  return null;
}
