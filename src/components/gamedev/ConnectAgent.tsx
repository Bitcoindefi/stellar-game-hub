"use client";

import { useState } from "react";
import { useT } from "@/components/i18n/I18nProvider";
import { MCP_CLIENTS, MCP_URL } from "@/lib/mcp/connect";

/** Cómo un dev conecta su agente de IA al servidor MCP del hub (src/lib/mcp/server.ts). */
export function ConnectAgent() {
  const t = useT().resources.agent;
  const options = [
    ...MCP_CLIENTS.map((c) => ({ id: c.id as string, name: c.name as string, hint: "file" in c ? t.inFile(c.file) : t.run, code: c.code as string })),
    { id: "other", name: t.other, hint: t.otherHint, code: MCP_URL },
  ];
  return (
    <section id="agente" className="panel mt-8 scroll-mt-24 p-4 sm:p-6">
      <h2 className="heading text-[1.375rem]">{t.title}</h2>
      <p className="mt-1 max-w-[68ch] text-sm text-muted">{t.body}</p>
      <ul className="mt-5 grid gap-5 lg:grid-cols-2">
        {options.map((o) => (
          <Option key={o.id} {...o} />
        ))}
      </ul>
      <h3 className="heading mt-6 text-base">{t.tryTitle}</h3>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
        {t.examples.map((example) => (
          <li key={example}>{example}</li>
        ))}
      </ul>
      <p className="mt-4 max-w-[68ch] text-[0.8125rem] text-muted">{t.note}</p>
    </section>
  );
}

function Option({ name, hint, code }: { name: string; hint: string; code: string }) {
  const t = useT().resources.agent;
  const [copied, setCopied] = useState(false);
  return (
    <li className="flex min-w-0 flex-col">
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h3 className="heading text-base">{name}</h3>
          <p className="text-[0.8125rem] text-muted">{hint}</p>
        </div>
        <button
          type="button"
          aria-label={copied ? t.copied : t.copyLabel(name)}
          className="btn btn-secondary btn-sm shrink-0"
          onClick={() =>
            navigator.clipboard
              .writeText(code)
              .then(() => setCopied(true))
              .catch(() => {})
          }
        >
          {copied ? t.copied : t.copy}
        </button>
      </div>
      {/* Con teclado, el foco permite correr el código de costado. */}
      <pre tabIndex={0} className="mt-2 flex-1 overflow-x-auto rounded-(--radius-panel) bg-surface-2 p-3 font-mono text-[0.8125rem]">
        <code>{code}</code>
      </pre>
    </li>
  );
}
