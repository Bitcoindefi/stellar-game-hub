/**
 * Idiomas del hub. Cada página existe en `/es/...` y en `/en/...`; una URL sin
 * prefijo (`/`, `/games/runa`) redirige a la que le toca al visitante.
 */
export const LOCALES = ["es", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "es";

/** Cookie donde queda la elección explícita del selector de idioma. */
export const LANG_COOKIE = "sgh_lang";

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

/** Países de habla hispana (ISO 3166-1 alfa-2). */
export const SPANISH_SPEAKING_COUNTRIES = new Set([
  "AR", "BO", "CL", "CO", "CR", "CU", "DO", "EC", "ES", "GQ", "GT", "HN", "MX", "NI", "PA", "PE", "PR", "PY", "SV", "UY", "VE",
]);

/**
 * Qué idioma le toca a un visitante que llega a una URL sin prefijo:
 *  1. el que eligió con el selector (cookie), si eligió;
 *  2. si no, según el país: español en países de habla hispana, inglés en el resto;
 *  3. si el país no se conoce (desarrollo local, proxy sin geolocalización),
 *     el idioma del navegador; y si tampoco, español.
 */
export function pickLocale({
  cookie,
  country,
  acceptLanguage,
}: {
  cookie?: string | null;
  country?: string | null;
  acceptLanguage?: string | null;
}): Locale {
  if (isLocale(cookie)) return cookie;
  const code = country?.trim().toUpperCase();
  if (code && /^[A-Z]{2}$/.test(code) && code !== "XX") return SPANISH_SPEAKING_COUNTRIES.has(code) ? "es" : "en";
  const first = acceptLanguage?.split(",")[0]?.trim().toLowerCase();
  if (first) return first.startsWith("es") ? "es" : "en";
  return DEFAULT_LOCALE;
}

/** Separa el prefijo de idioma de un pathname: "/en/games/runa" -> ["en", "/games/runa"]. */
export function splitLocale(pathname: string): [Locale | null, string] {
  const [, first, ...rest] = pathname.split("/");
  if (!isLocale(first)) return [null, pathname || "/"];
  return [first, `/${rest.join("/")}`];
}

/** Antepone el idioma a una ruta interna: ("en", "/explorar") -> "/en/explorar". */
export function localePath(lang: Locale, path: string) {
  if (!path.startsWith("/")) return path;
  return path === "/" ? `/${lang}` : `/${lang}${path}`;
}
