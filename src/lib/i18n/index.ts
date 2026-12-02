import type { Locale } from "./config";
import { en } from "./dictionaries/en";
import { es, type Dictionary } from "./dictionaries/es";

const dictionaries: Record<Locale, Dictionary> = { es, en };

/** Los textos de la interfaz en un idioma. */
export function getDictionary(lang: Locale): Dictionary {
  return dictionaries[lang] ?? es;
}

export type { Dictionary };
