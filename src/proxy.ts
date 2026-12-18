import { NextResponse, type NextRequest } from "next/server";
import { games } from "@/lib/games/catalog";
import { ORIGINS } from "@/lib/games/frame-policy";
import { getDictionary } from "@/lib/i18n";
import { LANG_COOKIE, localePath, pickLocale, splitLocale, type Locale } from "@/lib/i18n/config";
import { SITE_URL } from "@/lib/site";
import { gameIdFromPath, isHostedBuildFile, servedOnGamesOrigin } from "@/lib/takedowns/model";
import { removedGameIds } from "@/lib/takedowns/store";

/**
 * Cuatro trabajos antes de renderizar:
 *
 * 1. Origen de juegos. Si `NEXT_PUBLIC_GAMES_ORIGIN` apunta a este mismo
 *    deploy con otro dominio (un alias), en ese dominio sólo se sirven los
 *    builds (`/games/`) y el SDK. Todo lo demás redirige al hub: una página
 *    del hub en el origen de los juegos quedaría al alcance de ellos.
 *
 * 2. Bajas. Un juego dado de baja (lista en Vercel Blob, ver
 *    src/lib/takedowns) responde 410 en su ficha, su launcher y cada archivo
 *    de su build alojado, sin redeploy.
 *
 * 3. Idioma. Cada página vive en `/es/...` y `/en/...`. Una URL sin prefijo
 *    redirige a la que le toca al visitante: la que eligió con el selector, o
 *    según su país (español en países de habla hispana, inglés en el resto).
 *    Las URLs con prefijo no se tocan nunca, así los buscadores pueden indexar
 *    los dos idiomas.
 *
 * 4. Ids fuera del catálogo -> 404 real. Con Cache Components no existe
 *    `dynamicParams = false`, y un notFound() dentro de una página con
 *    prerender parcial llega cuando el shell ya salió con status 200. Acá se
 *    corta antes: se reescribe a una ruta que no existe y Next responde su
 *    página 404 con status 404.
 */
const known = new Set(games.map((g) => g.id));
const gamesHost = ORIGINS.gamesOrigin ? new URL(ORIGINS.gamesOrigin).host : null;

const GONE_HEADERS = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };

function escapeHtml(text: string) {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/** La página del 410: chica, sin depender de la app, en el idioma de la URL. */
function goneResponse(lang: Locale) {
  const t = getDictionary(lang).gone;
  const html = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${escapeHtml(t.title)}</title><style>body{margin:0;min-height:100dvh;display:grid;place-items:center;background:#000;color:#f2f2f2;font:16px/1.5 system-ui,sans-serif;padding:24px}main{max-width:32rem}h1{font-size:1.5rem;margin:0 0 .5rem}p{color:#a3a3a3;margin:0 0 1.25rem}a{color:#f2f2f2;margin-right:1.25rem}</style></head><body><main><h1>${escapeHtml(t.title)}</h1><p>${escapeHtml(t.body)}</p><a href="${localePath(lang, "/")}">${escapeHtml(t.store)}</a><a href="${localePath(lang, "/legal/takedown")}">${escapeHtml(t.legal)}</a></main></body></html>`;
  return new NextResponse(html, { status: 410, headers: { ...GONE_HEADERS, "Content-Type": "text/html; charset=utf-8" } });
}

async function isRemoved(id: string | null) {
  if (!id) return false;
  return (await removedGameIds()).has(id);
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (gamesHost && request.headers.get("host") === gamesHost && !servedOnGamesOrigin(pathname)) {
    return NextResponse.redirect(new URL(`${pathname}${search}`, SITE_URL), 308);
  }

  // Un archivo de un build alojado: sólo importa si el juego está de baja.
  if (isHostedBuildFile(pathname)) {
    if (await isRemoved(gameIdFromPath(pathname))) {
      return new NextResponse("410 Gone", { status: 410, headers: { ...GONE_HEADERS, "Content-Type": "text/plain; charset=utf-8" } });
    }
    return NextResponse.next();
  }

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
  if ((section === "games" || section === "play") && id) {
    if (!known.has(decodeURIComponent(id))) {
      return NextResponse.rewrite(new URL(`/${lang}/_juego-inexistente`, request.url));
    }
    if (await isRemoved(gameIdFromPath(pathname))) return goneResponse(lang);
  }
  return NextResponse.next();
}

export const config = {
  // Todo menos la API, los internos de Next y los archivos estáticos o de
  // metadata (cualquier ruta con extensión: capturas, íconos, sw.js, sitemap).
  // Los archivos de los builds alojados sí pasan, para poder darlos de baja.
  matcher: ["/((?!api/|_next/|.*\\.[\\w]+$).*)", "/games/:path*"],
};
