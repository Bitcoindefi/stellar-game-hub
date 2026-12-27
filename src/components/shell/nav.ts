import type { Dictionary } from "@/lib/i18n";
import { dailyGame } from "@/lib/daily/game";
import type { GameManifest } from "@/lib/games/types";
import { isOtherChain, section } from "@/lib/games/labels";
import { IconCreate, IconDaily, IconGames, IconLibrary, IconRanking } from "./icons";

/**
 * La navegación del hub, una sola vez. Las mismas entradas, en el mismo orden y
 * con el mismo ícono van arriba en computadora y abajo en el celular; la
 * portada es la marca. Una entrada con más de una página tiene sus pestañas
 * (`TABS`), que salen debajo de la barra en cualquiera de ellas.
 */
export type NavKey = "games" | "daily" | "boards" | "library" | "create";

type Tab = { href: string; label: (t: Dictionary) => string };

export const TABS: Partial<Record<NavKey, Tab[]>> = {
  games: [
    { href: "/explorar", label: (t) => t.ux.tabs.all },
    { href: "/web3", label: (t) => t.ux.tabs.stellar },
    { href: "/web3/otras-cadenas", label: (t) => t.ux.tabs.others },
  ],
  create: [
    { href: "/recursos", label: (t) => t.nav.resources },
    { href: "/modelos", label: (t) => t.nav.models },
  ],
};

/** Adónde lleva "crear" en todo el hub: la primera pestaña del grupo. */
export const CREATE_HREF = TABS.create![0].href;

export const NAV: { key: NavKey; href: string; icon: () => React.ReactNode }[] = [
  { key: "games", href: "/explorar", icon: IconGames },
  // Sin contratos desplegados el Desafío diario está apagado y no se ofrece.
  ...(dailyGame ? [{ key: "daily" as const, href: "/desafio", icon: IconDaily }] : []),
  { key: "boards", href: "/ranking", icon: IconRanking },
  { key: "library", href: "/library", icon: IconLibrary },
  { key: "create", href: CREATE_HREF, icon: IconCreate },
];

/** La pestaña que corresponde a una ruta: la más larga que coincide. */
function tabOf(path: string) {
  let best: { key: NavKey; href: string } | null = null;
  for (const [key, tabs] of Object.entries(TABS) as [NavKey, Tab[]][]) {
    for (const { href } of tabs) {
      if ((path === href || path.startsWith(`${href}/`)) && href.length > (best?.href.length ?? 0)) best = { key, href };
    }
  }
  return best;
}

/**
 * Qué queda marcado. La ficha de un juego cuenta como su estante: Juegos, En
 * Stellar u Otras cadenas.
 */
export function whereAmI(path: string, game?: GameManifest): { key: NavKey | null; tab: string | null } {
  if (game) return { key: "games", tab: section(game) === "juegos" ? "/explorar" : isOtherChain(game) ? "/web3/otras-cadenas" : "/web3" };
  const tab = tabOf(path);
  if (tab) return { key: tab.key, tab: tab.href };
  return { key: NAV.find(({ href }) => path === href || path.startsWith(`${href}/`))?.key ?? null, tab: null };
}
