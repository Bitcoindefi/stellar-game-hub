import { splitLocale, type Locale } from "./i18n/config";
import { communitySlug } from "./studio/ids";
import { buildIdFromPath, gameIdFromPath, isTakedownCheckedFile, servedOnGamesOrigin } from "./takedowns/model";

/**
 * Las decisiones del proxy (src/proxy.ts) y de las redirecciones del origen
 * de juegos (next.config.ts), como funciones puras para poder probarlas.
 */

/**
 * La URL del hub para una ruta, armada a mano: la ruta va en `pathname` y
 * nunca se interpreta como URL. Con `new URL("//otro.sitio/x", hub)` saldría
 * otro host; así no.
 */
export function hubUrl(pathname: string, search: string, siteUrl: string): URL {
  const url = new URL(siteUrl);
  url.pathname = pathname.replace(/^[/\\]+/, "/");
  url.search = search;
  return url;
}

/**
 * Un archivo adentro de un build alojado (`/games/<id>/<algo>`), de un juego de
 * la comunidad (`/community/<nombre>/<versión>/<algo>`) o del SDK (`/sdk/<algo>`).
 */
export function isBuildFile(pathname: string): boolean {
  return /^\/games\/[^/]+\/[^/].*$/.test(pathname) || /^\/community\/[^/]+\/[^/]+\/[^/].*$/.test(pathname) || /^\/sdk\/[^/].*$/.test(pathname);
}

/** Una ruta que el navegador abre como página: no es la API, ni un interno de Next, ni un archivo. */
export function isPageLoad(pathname: string): boolean {
  return !pathname.startsWith("/api/") && !pathname.startsWith("/_next/") && !/\.\w+$/.test(pathname);
}

export type RouteInput = {
  /** El header Host del pedido. */
  host: string | null;
  pathname: string;
  /** El host del origen de juegos si es un alias de este deploy, o null. */
  gamesHost: string | null;
  /** `NEXT_PUBLIC_SGH_DEV_GAMES=1`: se sirven los builds de prueba (`/games/_*`). */
  devGames: boolean;
  /** Los ids del catálogo. */
  known: ReadonlySet<string>;
  /** Si un juego está dado de baja. Se llama sólo cuando hace falta (lee Blob). */
  isRemoved: (id: string) => boolean | Promise<boolean>;
  /** Si hay un juego de la comunidad publicado con ese nombre. Sin esto, ninguno. */
  isPublished?: (slug: string) => boolean | Promise<boolean>;
};

export type RouteDecision =
  | { kind: "next" }
  /** 404 sin página: algo que no se sirve en este dominio, o un build de prueba en producción. */
  | { kind: "not-found" }
  /** 308 a la misma ruta en el hub: una página pedida en el origen de juegos. */
  | { kind: "to-hub" }
  /** 410 en texto: un archivo del build de un juego dado de baja. */
  | { kind: "gone-file" }
  /** 410 con página: la ficha o el launcher de un juego dado de baja. */
  | { kind: "gone-page"; lang: Locale }
  /** Un id fuera del catálogo: se reescribe a una ruta inexistente para el 404 real. */
  | { kind: "unknown-game"; lang: Locale }
  /** La ficha o el launcher de un juego de la comunidad: tienen su propia página, con la misma dirección que los demás. */
  | { kind: "community"; lang: Locale; slug: string; page: "game" | "play" }
  /** Sin prefijo de idioma: el proxy elige el idioma y redirige. */
  | { kind: "pick-locale" };

function decode(segment: string): string | null {
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}

export async function decideRoute(input: RouteInput): Promise<RouteDecision> {
  const { host, pathname, gamesHost, devGames, known, isRemoved } = input;

  // 1. En el origen de juegos sólo hay builds y SDK. Una página va al hub;
  //    cualquier otra cosa (API, internos de Next, archivos de la raíz) no
  //    existe acá. next.config.ts ya redirige lo que el proxy no ve.
  if (gamesHost && host === gamesHost && !servedOnGamesOrigin(pathname)) {
    return isPageLoad(pathname) ? { kind: "to-hub" } : { kind: "not-found" };
  }

  // 2. Los builds de prueba (`/games/_<algo>/`) existen sólo con los juegos
  //    de prueba prendidos. En producción, 404: nunca corren en el origen del hub.
  const buildId = buildIdFromPath(pathname);
  if (buildId?.startsWith("_") && !devGames) return { kind: "not-found" };

  // 3. La entrada o un binario grande de un build alojado: 410 si está de baja.
  if (isTakedownCheckedFile(pathname)) {
    return buildId && (await isRemoved(buildId)) ? { kind: "gone-file" } : { kind: "next" };
  }

  // Cualquier otro archivo (el SDK, otros archivos de un build) o la API: el
  // matcher ya no los manda acá, pero si llegan, siguen de largo.
  if (!isPageLoad(pathname)) return { kind: "next" };

  // Un archivo dentro de un build alojado o del SDK aunque no tenga
  // extensión (LICENSE, LICENCE, COPYING): se sirve tal cual. Sin esto la
  // redirección de idioma lo mandaba a /es/games/<id>/LICENSE, que es un 404.
  // `/games/<id>` y `/games/<id>/` sí redirigen: llevan a la ficha del juego.
  if (isBuildFile(pathname)) return { kind: "next" };

  // 4. Idioma.
  const [lang, path] = splitLocale(pathname);
  if (!lang) return { kind: "pick-locale" };

  // 5. Ficha y launcher: 404 fuera del catálogo, 410 si está de baja.
  const [, section, id] = path.split("/");
  if ((section === "games" || section === "play") && id) {
    const decoded = decode(id);
    const slug = decoded && communitySlug(decoded);
    if (slug && !known.has(decoded)) {
      if (await isRemoved(decoded)) return { kind: "gone-page", lang };
      return (await input.isPublished?.(slug)) ? { kind: "community", lang, slug, page: section === "games" ? "game" : "play" } : { kind: "unknown-game", lang };
    }
    if (!decoded || !known.has(decoded)) return { kind: "unknown-game", lang };
    const gameId = gameIdFromPath(pathname);
    if (gameId && (await isRemoved(gameId))) return { kind: "gone-page", lang };
  }
  return { kind: "next" };
}

export function escapeRegex(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export type RedirectRule = {
  source: string;
  destination: string;
  permanent: boolean;
  has: { type: "host"; value: string }[];
};

/** El patrón de rutas que el origen de juegos no sirve: todo menos `/games/`, `/community/` y `/sdk/`. */
export const NOT_ON_GAMES_ORIGIN = "/:path((?!games/|community/|sdk/).*)";

/**
 * Las redirecciones del origen de juegos, para `redirects()` de next.config.
 * Corren antes que el proxy y que los archivos de `public/`, así que cubren
 * también lo que el matcher del proxy no ve: `/api/*`, `sw.js`, `robots.txt`,
 * el sitemap y las capturas. Todo eso va al hub con un 308. Lo único que
 * Next sirve antes de las redirecciones son los archivos de `/_next/static/`
 * (JavaScript y CSS públicos e inmutables).
 *
 * Sólo hace falta si el origen de juegos es un alias de este mismo deploy. Si
 * el origen de juegos es el mismo host del hub (un error de configuración),
 * no se arma nada: si no, el hub se redirigiría a sí mismo.
 */
export function gamesHostRedirects(gamesOrigin: string | null | undefined, siteUrl: string): RedirectRule[] {
  if (!gamesOrigin) return [];
  let games: URL;
  let site: URL;
  try {
    games = new URL(gamesOrigin);
    site = new URL(siteUrl);
  } catch {
    return [];
  }
  if (games.hostname === site.hostname) return [];
  return [
    {
      source: NOT_ON_GAMES_ORIGIN,
      has: [{ type: "host", value: escapeRegex(games.hostname) }],
      destination: `${site.origin}/:path`,
      permanent: true,
    },
  ];
}
