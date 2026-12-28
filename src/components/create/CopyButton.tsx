"use client";

import { useEffect, useState } from "react";
import { useT } from "@/components/i18n/I18nProvider";

/** Copia un texto y lo dice. Si el navegador no deja, avisa que se copie a mano. */
export function CopyButton({ text, label, className = "btn btn-secondary" }: { text: string; label?: string; className?: string }) {
  const t = useT().create;
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  useEffect(() => {
    if (state !== "copied") return;
    const timer = setTimeout(() => setState("idle"), 2500);
    return () => clearTimeout(timer);
  }, [state]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("failed");
    }
  }

  return (
    <>
      <button type="button" className={className} onClick={copy}>
        {state === "copied" ? t.copied : (label ?? t.copy)}
      </button>
      <span role="status" className={state === "failed" ? "text-sm text-muted" : "sr-only"}>
        {state === "failed" ? t.copyFailed : state === "copied" ? t.copied : ""}
      </span>
    </>
  );
}
