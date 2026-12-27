"use client";

import { useRef, useState } from "react";
import { useT } from "@/components/i18n/I18nProvider";
import { readDrop, readPicked } from "@/lib/studio/browser";
import { LIMITS, MB } from "@/lib/studio/limits";
import { PackError, type SourceFile } from "@/lib/studio/pack";
import { prepareBuild, type Prepared } from "@/lib/studio/prepare";

export function formatSize(bytes: number, locale: string) {
  const mb = bytes / MB;
  return mb >= 1 ? `${mb.toLocaleString(locale, { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(bytes / 1024)).toLocaleString(locale)} KB`;
}

/** Dónde se suelta el juego: una carpeta, un ZIP o un HTML. Todo se lee acá, en el navegador; nada se sube todavía. */
export function DropZone({ value, onChange }: { value: Prepared | null; onChange: (value: Prepared | null) => void }) {
  const dict = useT();
  const t = dict.studio.publish;
  const folder = useRef<HTMLInputElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const take = async (read: Promise<SourceFile[]>) => {
    setReading(true);
    setError(null);
    try {
      onChange(prepareBuild(await read));
    } catch (e) {
      if (!(e instanceof PackError)) console.info(e);
      const { code, detail } = e instanceof PackError ? e : { code: "malformed", detail: "" };
      setError((dict.studio.problems[code] ?? dict.studio.problems.malformed)(detail ?? ""));
      onChange(null);
    } finally {
      setReading(false);
    }
  };
  const picked = (input: HTMLInputElement) => {
    if (input.files?.length) void take(readPicked(Array.from(input.files)));
    input.value = "";
  };

  const buttons = (
    <div className="flex flex-wrap gap-2">
      <button type="button" onClick={() => folder.current?.click()} disabled={reading} className={`btn ${value ? "btn-secondary btn-sm" : "btn-primary"}`}>
        {t.pickFolder}
      </button>
      <button type="button" onClick={() => file.current?.click()} disabled={reading} className={`btn btn-secondary ${value ? "btn-sm" : ""}`}>
        {t.pickFile}
      </button>
    </div>
  );

  return (
    <div>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          void take(readDrop(e.dataTransfer));
        }}
        className={`rounded-(--radius-screen) border-2 border-dashed p-5 sm:p-6 ${over ? "border-accent bg-surface-2" : "border-line bg-surface"}`}
      >
        {/* El navegador sólo entrega carpetas enteras con este atributo, que React no conoce. */}
        <input ref={folder} type="file" multiple hidden {...{ webkitdirectory: "" }} onChange={(e) => picked(e.currentTarget)} />
        <input ref={file} type="file" accept=".zip,.html,.htm" hidden onChange={(e) => picked(e.currentTarget)} />
        <div role="status">
          {reading ? (
            <p className="heading text-base">{t.reading}</p>
          ) : value ? (
            <>
              <p className="heading text-base">{t.ready(value.files.length, formatSize(value.bytes, dict.locale))}</p>
              <ul className="mt-2 space-y-1 text-sm text-muted">
                {value.root && <li>{t.root(value.root)}</li>}
                {value.ignored > 0 && <li>{t.ignored(value.ignored)}</li>}
                {value.patched > 0 && <li>{t.patched}</li>}
              </ul>
            </>
          ) : (
            <>
              <p className="heading text-lg">{over ? t.dropNow : t.dropTitle}</p>
              <p className="mt-1 text-muted">{t.dropBody}</p>
            </>
          )}
        </div>
        <div className="mt-4">{buttons}</div>
        {!value && <p className="mt-4 text-[0.8125rem] text-muted">{t.dropLimits(LIMITS.buildBytes / MB, LIMITS.files, LIMITS.fileBytes / MB)}</p>}
      </div>
      {error && (
        <p role="alert" className="mt-3 rounded-(--radius-control) border border-danger px-3 py-2.5 text-sm">
          {error}
        </p>
      )}
      <details className="mt-3 text-sm text-muted">
        <summary className="cursor-pointer py-1 hover:text-text">{t.how}</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          {t.howItems.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </details>
    </div>
  );
}
