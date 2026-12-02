"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { LANG_COOKIE, LOCALES, localePath, splitLocale } from "@/lib/i18n/config";
import { useLang, useT } from "./I18nProvider";

/**
 * Cambia al otro idioma. Guarda la elección en una cookie (así una URL sin
 * prefijo vuelve a este idioma) y lleva a la misma página en el otro idioma.
 * `compact` muestra sólo el globo y el código, para la barra del celular.
 */
export function LanguageSwitch({ compact }: { compact?: boolean }) {
  // useSearchParams necesita un límite de Suspense en páginas estáticas.
  return (
    <Suspense fallback={<Switch search="" compact={compact} />}>
      <SwitchWithSearch compact={compact} />
    </Suspense>
  );
}

function SwitchWithSearch({ compact }: { compact?: boolean }) {
  const search = useSearchParams().toString();
  return <Switch search={search} compact={compact} />;
}

function Switch({ search, compact }: { search: string; compact?: boolean }) {
  const lang = useLang();
  const t = useT();
  const [, path] = splitLocale(usePathname());
  const other = LOCALES.find((code) => code !== lang) ?? lang;

  return (
    // Navegación completa a propósito: cambia el <html lang> y todo el árbol.
    <a
      href={`${localePath(other, path)}${search ? `?${search}` : ""}`}
      hrefLang={other}
      lang={other}
      aria-label={t.nav.switchLanguage}
      title={t.nav.switchLanguage}
      onClick={() => {
        document.cookie = `${LANG_COOKIE}=${other}; path=/; max-age=31536000; samesite=lax`;
      }}
      className={`btn btn-ghost btn-sm ${compact ? "px-2" : ""}`}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18" />
        <path d="M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18Z" />
      </svg>
      {compact ? <span className="uppercase">{other}</span> : t.nav.otherLanguage}
    </a>
  );
}
