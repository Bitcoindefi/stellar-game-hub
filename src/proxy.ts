import { NextResponse, type NextRequest } from "next/server";
import { games } from "@/lib/games/catalog";
import { LANG_COOKIE, localePath, pickLocale, splitLocale } from "@/lib/i18n/config";

/**
 * Dos trabajos antes de renderizar:
 *
 * 1. Idioma. Cada página vive en `/es/...` y `/en/...`. Una URL sin prefijo
 *    redirige a la que le toca al visitante: la que eligió con el selector, o
 *    según su país (español en países de habla hispana, inglés en el resto).
 *    Las URLs con prefijo no se tocan nunca, así los buscadores pueden indexar
 *    los dos idiomas.
 *
 * 2. Ids fuera del catálogo -> 404 real. Con Cache Components no existe
 *    `dynamicParams = false`, y un notFound() dentro de una página con
 *    prerender parcial llega cuando el shell ya salió con status 200. Acá se
 *    corta antes: se reescribe a una ruta que no existe y Next responde su
 *    página 404 con status 404.
 */
const known = new Set(games.map((g) => g.id));

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const [lang, path] = splitLocale(pathname);

  if (!lang) {
    const locale = pickLocale({
      cookie: request.cookies.get(LANG_COOKIE)?.value,
      country: request.headers.get("x-vercel-ip-country"),
      acceptLanguage: request.headers.get("accept-language"),
    });
    const response = NextResponse.redirect(new URL(`${localePath(locale, pathname)}${search}`, request.url), 307);
    // La respuesta depende de quién pregunta: no se guarda en caches compartidos.
    response.headers.set("Cache-Control", "private, no-store");
    response.headers.set("Vary", "Accept-Language, Cookie");
    return response;
  }

  const [, section, id] = path.split("/");
  if ((section === "games" || section === "play") && id && !known.has(decodeURIComponent(id))) {
    return NextResponse.rewrite(new URL(`/${lang}/_juego-inexistente`, request.url));
  }
  return NextResponse.next();
}

export const config = {
  // Todo menos la API, los internos de Next y los archivos estáticos o de
  // metadata (cualquier ruta con extensión: capturas, íconos, sw.js, sitemap).
  matcher: ["/((?!api/|_next/|.*\\.[\\w]+$).*)"],
};
