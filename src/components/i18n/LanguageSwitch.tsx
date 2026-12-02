"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { LANG_COOKIE, LOCALES, localePath, splitLocale, type Locale } from "@/lib/i18n/config";
import { useLang, useT } from "./I18nProvider";

const NAMES: Record<Locale, string> = { es: "Español", en: "English" };

/**
 * Selector de idioma. Guarda la elección en una cookie (así una URL sin
 * prefijo vuelve a este idioma) y lleva a la misma página en el otro idioma.
 */
export function LanguageSwitch() {
  // useSearchParams necesita un límite de Suspense en páginas estáticas.
  return (
    <Suspense fallback={<Switch search="" />}>
      <SwitchWithSearch />
    </Suspense>
  );
}

function SwitchWithSearch() {
  const search = useSearchParams().toString();
  return <Switch search={search} />;
}

function Switch({ search }: { search: string }) {
  const lang = useLang();
  const t = useT();
  const [, path] = splitLocale(usePathname());

  return (
    <div role="group" aria-label={t.nav.language} className="flex rounded-(--radius-control) bg-surface-2 p-0.5">
      {LOCALES.map((code) => {
        const active = code === lang;
        return (
          // Navegación completa a propósito: cambia el <html lang> y todo el árbol.
          <a
            key={code}
            href={`${localePath(code, path)}${search ? `?${search}` : ""}`}
            hrefLang={code}
            lang={code}
            aria-current={active ? "true" : undefined}
            title={NAMES[code]}
            onClick={() => {
              document.cookie = `${LANG_COOKIE}=${code}; path=/; max-age=31536000; samesite=lax`;
            }}
            className={`grid h-7 min-w-9 place-items-center rounded-[4px] px-2 text-xs font-semibold uppercase transition-colors ${
              active ? "bg-surface-3 text-text" : "text-faint hover:text-text"
            }`}
          >
            {code}
            <span className="sr-only">: {NAMES[code]}</span>
          </a>
        );
      })}
    </div>
  );
}
