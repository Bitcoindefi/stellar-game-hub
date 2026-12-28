"use client";

import { useState } from "react";
import { useLang, useT } from "@/components/i18n/I18nProvider";
import { MAX_IDEA, buildPrompt } from "@/lib/agents/prompt";
import { CopyButton } from "./CopyButton";

/** La idea de la persona y, al lado, el pedido entero que se va a llevar. */
export function PromptBuilder() {
  const t = useT().create;
  const lang = useLang();
  const [idea, setIdea] = useState("");
  const prompt = buildPrompt({ idea, lang });

  return (
    <div className="grid gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      <div>
        <label className="heading text-[1.375rem]" htmlFor="idea">
          {t.ideaLabel}
        </label>
        <textarea
          id="idea"
          rows={5}
          maxLength={MAX_IDEA}
          value={idea}
          onChange={(e) => setIdea(e.target.value)}
          placeholder={t.ideaPlaceholder}
          aria-describedby="idea-ayuda"
          className="input mt-3 h-auto w-full resize-y py-3 text-base leading-relaxed"
        />
        <p id="idea-ayuda" className="mt-2 text-sm text-muted">
          {t.ideaHint}
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <CopyButton text={prompt} label={t.copyPrompt} className="btn btn-primary btn-lg" />
        </div>
      </div>
      <figure className="min-w-0">
        <figcaption className="text-sm font-semibold text-muted">{t.promptLabel}</figcaption>
        <pre tabIndex={0} className="mt-3 max-h-[22rem] overflow-y-auto lg:max-h-none rounded-(--radius-panel) bg-surface p-4 font-mono text-[0.8125rem] leading-relaxed break-words whitespace-pre-wrap text-text md:p-5">
          {prompt}
        </pre>
      </figure>
    </div>
  );
}
