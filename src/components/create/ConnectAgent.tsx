"use client";

import { useState } from "react";
import { useT } from "@/components/i18n/I18nProvider";
import { CLIENTS, type ClientId } from "@/lib/agents/clients";
import { CopyButton } from "./CopyButton";

/** Los pasos para conectar el servidor MCP del hub, según el agente. */
export function ConnectAgent() {
  const t = useT().create;
  const [id, setId] = useState<ClientId>("claude-code");
  const client = CLIENTS.find((c) => c.id === id)!;

  return (
    <>
      <div className="no-scrollbar -mx-4 mt-5 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0" role="group" aria-label={t.clientLabel}>
        {CLIENTS.map((c) => (
          <button key={c.id} type="button" className="tag" aria-pressed={c.id === id} onClick={() => setId(c.id)}>
            {c.name ?? t.otherClient}
          </button>
        ))}
      </div>
      <div className="mt-6 grid gap-x-10 gap-y-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <ol className="flex max-w-[52ch] list-decimal flex-col gap-2 pl-5 marker:text-muted">
          {t.clients[id].map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <div className="min-w-0">
          <pre tabIndex={0} className="overflow-x-auto rounded-(--radius-panel) bg-surface p-4 font-mono text-[0.8125rem] leading-relaxed text-text">
            {client.code}
          </pre>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <CopyButton key={id} text={client.code} />
          </div>
        </div>
      </div>
    </>
  );
}
