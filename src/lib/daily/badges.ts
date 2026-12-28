import type { Dictionary } from "@/lib/i18n";

/** La ficha de cada logro del contrato de 2048, en el orden de sus bits. */
export const BADGE_TILES = [512, 1024, 2048, 4096, 8192] as const;

/** Un logro del contrato: lo que lleva la ficha, y cómo se dice que está o que falta. */
export type Badge = { label: string; earned: string; missing: string };

/** Los logros que da el contrato de un juego, en el orden de sus bits. */
export function badgesOf(gameId: string, dict: Dictionary): Badge[] {
  const t = dict.daily;
  if (gameId === "apagon") return [t.apagon.badge];
  return BADGE_TILES.map((tile) => {
    const name = tile.toLocaleString(dict.locale);
    return { label: String(tile), earned: t.badgeEarned(name), missing: t.badgeMissing(name) };
  });
}

/** Los de una máscara del contrato. */
export const badgesIn = (badges: Badge[], mask: number) => badges.filter((_, bit) => mask & (1 << bit));
