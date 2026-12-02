"use client";

import { createContext, useCallback, useContext } from "react";
import { getDictionary } from "@/lib/i18n";
import { localePath, type Locale } from "@/lib/i18n/config";

const LangContext = createContext<Locale>("es");

/** Pone el idioma de la URL al alcance de los componentes de cliente. */
export function I18nProvider({ lang, children }: { lang: Locale; children: React.ReactNode }) {
  return <LangContext.Provider value={lang}>{children}</LangContext.Provider>;
}

export function useLang() {
  return useContext(LangContext);
}

/** Los textos de la interfaz en el idioma actual. */
export function useT() {
  return getDictionary(useLang());
}

/** Devuelve una función que antepone el idioma actual a una ruta interna. */
export function useLocalePath() {
  const lang = useLang();
  return useCallback((path: string) => localePath(lang, path), [lang]);
}
