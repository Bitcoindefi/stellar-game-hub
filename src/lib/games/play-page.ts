import type { Metadata } from "next";
import { getDictionary } from "@/lib/i18n";
import type { Locale } from "@/lib/i18n/config";
import { getGame } from "./catalog";
import { localize } from "./i18n";
import type { GameManifest } from "./types";

/**
 * El juego del launcher (/[lang]/play/[id]) con sus textos en el idioma de la
 * página: título, aviso y logros. Sin esto /en/play/cuatro-en-linea decía
 * "Cuatro en línea" en vez de "Four in a Row".
 */
export function playGame(id: string, lang: Locale): GameManifest | undefined {
  const game = getGame(id);
  return game ? localize(game, lang) : undefined;
}

/** Los metadatos del launcher. No se indexa: la página pública de cada juego es su ficha. */
export function playMetadata(id: string, lang: Locale): Metadata {
  const game = playGame(id, lang);
  if (!game) return {};
  return {
    title: getDictionary(lang).play.metaTitle(game.title),
    robots: { index: false },
    alternates: { canonical: `/${lang}/games/${game.id}` },
  };
}
