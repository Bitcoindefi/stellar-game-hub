"use client";

import { useId } from "react";

/** Los campos del formulario de publicar. Una etiqueta, el control y una ayuda abajo; el error reemplaza a la ayuda. */

function Hint({ id, hint, error }: { id: string; hint?: string; error?: string | null }) {
  if (!hint && !error) return null;
  return (
    <p id={id} className={`mt-1.5 text-[0.8125rem] ${error ? "text-danger" : "text-muted"}`}>
      {error ?? hint}
    </p>
  );
}

export function TextField({
  label,
  value,
  onChange,
  onBlur,
  hint,
  error,
  max,
  rows,
  type = "text",
  disabled,
  prefix,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  hint?: string;
  error?: string | null;
  max: number;
  /** Con renglones es un campo de varias líneas. */
  rows?: number;
  type?: "text" | "url";
  disabled?: boolean;
  /** Lo que va fijo adelante, como la dirección del sitio. */
  prefix?: string;
}) {
  const id = useId();
  const props = {
    id,
    value,
    maxLength: max,
    disabled,
    "aria-describedby": hint || error ? `${id}-hint` : undefined,
    "aria-invalid": error ? true : undefined,
    onBlur,
  };
  return (
    <div>
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      {rows ? (
        <textarea {...props} rows={rows} onChange={(e) => onChange(e.target.value)} className="input h-auto resize-y py-2.5 leading-relaxed" />
      ) : prefix ? (
        <div className="flex items-stretch">
          <span className="hidden items-center rounded-l-(--radius-control) border border-r-0 border-[#3d3d42] bg-surface px-3 text-sm text-muted sm:flex">{prefix}</span>
          <input {...props} type={type} onChange={(e) => onChange(e.target.value)} autoCapitalize="none" spellCheck={false} className="input min-w-0 flex-1 sm:rounded-l-none" />
        </div>
      ) : (
        <input {...props} type={type} onChange={(e) => onChange(e.target.value)} className="input" />
      )}
      <Hint id={`${id}-hint`} hint={hint} error={error} />
    </div>
  );
}

/** Elegir una (o varias, con `max`) entre pocas opciones, todas a la vista. */
export function Choice<T extends string>({
  label,
  options,
  value,
  onChange,
  hint,
  max = 1,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: readonly T[];
  onChange: (value: T[]) => void;
  hint?: string;
  max?: number;
}) {
  const id = useId();
  const pick = (option: T) => {
    if (max === 1) return onChange([option]);
    if (value.includes(option)) return onChange(value.filter((v) => v !== option));
    if (value.length < max) onChange([...value, option]);
  };
  return (
    <div role="group" aria-labelledby={`${id}-label`} aria-describedby={hint ? `${id}-hint` : undefined}>
      <p id={`${id}-label`} className="field-label">
        {label}
      </p>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const on = value.includes(option.value);
          return (
            <button key={option.value} type="button" aria-pressed={on} disabled={!on && max > 1 && value.length >= max} onClick={() => pick(option.value)} className="tag disabled:opacity-40">
              {option.label}
            </button>
          );
        })}
      </div>
      <Hint id={`${id}-hint`} hint={hint} />
    </div>
  );
}

export function SelectField({ label, value, options, onChange }: { label: string; value: string; options: { value: string; label: string }[]; onChange: (value: string) => void }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className="input">
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}
