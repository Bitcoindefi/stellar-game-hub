import type { Metadata } from "next";
import { LOCALES, localePath, type Locale } from "./config";

/**
 * `alternates` de una página: su URL canónica en este idioma y la misma página
 * en los demás (hreflang). `x-default` es la URL sin prefijo, que redirige
 * según el visitante.
 */
export function localeAlternates(lang: Locale, path: string): NonNullable<Metadata["alternates"]> {
  return {
    canonical: localePath(lang, path),
    languages: {
      ...Object.fromEntries(LOCALES.map((code) => [code, localePath(code, path)])),
      "x-default": path,
    },
  };
}
