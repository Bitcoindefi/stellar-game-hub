import { NextResponse, type NextRequest } from "next/server";
import { games } from "@/lib/games/catalog";
import { DEV_GAMES_ENABLED } from "@/lib/games/dev-games";
import { ORIGINS } from "@/lib/games/frame-policy";
import { getDictionary } from "@/lib/i18n";
import { LANG_COOKIE, localePath, pickLocale, type Locale } from "@/lib/i18n/config";
import { decideRoute, hubUrl } from "@/lib/routing";
import { SITE_URL } from "@/lib/site";
import { isPublished } from "@/lib/studio/published";
import { removedGameIds } from "@/lib/takedowns/store";

/**
 * Lo que pasa antes de renderizar. La decisión la toma `decideRoute`
 * (src/lib/routing.ts, con tests); acá sólo se arma la respuesta:
 *
 * 1. Origen de juegos. Si `NEXT_PUBLIC_GAMES_ORIGIN` apunta a este mismo
 *    deploy con otro dominio (un alias), ahí sólo se sirven los builds
 *    (`/games/`) y el SDK. Una página pedida ahí redirige al hub. La API y
 *    los archivos de la raíz (sw.js, robots.txt) los redirige antes
 *    next.config.ts, porque este proxy no los ve (ver el matcher).
 *
 * 2. Builds de prueba (`/games/_*`): 404 salvo con NEXT_PUBLIC_SGH_DEV_GAMES=1.
 *
 * 3. Bajas. Un juego dado de baja (lista en Vercel Blob, ver
 *    src/lib/takedowns) responde 410 en su ficha, su launcher y la entrada y
 *    los binarios grandes de su build alojado, sin redeploy.
 *
 * 4. Idioma. Cada página vive en `/es/...` y `/en/...`. Una URL sin prefijo
 *    redirige a la que le toca al visitante: la que eligió con el selector, o
 *    según su país (español en países de habla hispana, inglés en el resto).
 *    Las URLs con prefijo no se tocan nunca, así los buscadores pueden indexar
 *    los dos idiomas.
 *
 * 5. Ids fuera del catálogo -> 404 real. Con Cache Components no existe
 *    `dynamicParams = false`, y un notFound() dentro de una página con
 *    prerender parcial llega cuando el shell ya salió con status 200. Acá se
 *    corta antes: se reescribe a una ruta que no existe y Next responde su
 *    página 404 con status 404.
 *
 * 6. Juegos de la comunidad (`c-<nombre>`, ver src/lib/studio): no están en el
 *    catálogo sino en un registro que cambia sin deploy. Su ficha y su launcher
 *    son otras páginas, y acá se llega a ellas con la dirección de siempre.
 */
const known = new Set(games.map((g) => g.id));
const gamesHost = ORIGINS.gamesOrigin ? new URL(ORIGINS.gamesOrigin).host : null;

const NO_INDEX = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };

function escapeHtml(text: string) {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/** La página del 410: chica, sin depender de la app, en el idioma de la URL. */
function goneResponse(lang: Locale) {
  const t = getDictionary(lang).gone;
  const html = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${escapeHtml(t.title)}</title><style>body{margin:0;min-height:100dvh;display:grid;place-items:center;background:#000;color:#f2f2f2;font:16px/1.5 system-ui,sans-serif;padding:24px}main{max-width:32rem}h1{font-size:1.5rem;margin:0 0 .5rem}p{color:#a3a3a3;margin:0 0 1.25rem}a{color:#f2f2f2;margin-right:1.25rem}</style></head><body><main><h1>${escapeHtml(t.title)}</h1><p>${escapeHtml(t.body)}</p><a href="${localePath(lang, "/")}">${escapeHtml(t.store)}</a><a href="${localePath(lang, "/legal/takedown")}">${escapeHtml(t.legal)}</a></main></body></html>`;
  return new NextResponse(html, { status: 410, headers: { ...NO_INDEX, "Content-Type": "text/html; charset=utf-8" } });
}

function textResponse(status: number, body: string) {
  return new NextResponse(body, { status, headers: { ...NO_INDEX, "Content-Type": "text/plain; charset=utf-8" } });
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const decision = await decideRoute({
    host: request.headers.get("host"),
    pathname,
    gamesHost,
    devGames: DEV_GAMES_ENABLED,
    known,
    isRemoved: async (id) => (await removedGameIds()).has(id),
    isPublished,
  });

  switch (decision.kind) {
    case "next":
      return NextResponse.next();
    case "not-found":
      return textResponse(404, "404 Not Found");
    case "to-hub":
      return NextResponse.redirect(hubUrl(pathname, search, SITE_URL), 308);
    case "gone-file":
      return textResponse(410, "410 Gone");
    case "gone-page":
      return goneResponse(decision.lang);
    case "unknown-game":
      return NextResponse.rewrite(new URL(`/${decision.lang}/_juego-inexistente`, request.url));
    case "community":
      return NextResponse.rewrite(new URL(`/${decision.lang}/comunidad/${decision.slug}${decision.page === "play" ? "/jugar" : ""}${search}`, request.url));
    case "pick-locale": {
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
  }
}

export const config = {
  // 1. Las páginas: todo menos la API, el servidor MCP, los internos de Next y los archivos
  //    estáticos o de metadata (cualquier ruta con extensión: capturas,
  //    íconos, sw.js, sitemap). En el origen de juegos, eso que queda afuera
  //    lo redirige next.config.ts.
  // 2. De los builds alojados, sólo la entrada y los binarios grandes, para
  //    poder darlos de baja sin pagar una función por cada imagen o audio.
  //    Tiene que coincidir con TAKEDOWN_CHECKED_EXT (src/lib/takedowns/model.ts).
  matcher: ["/((?!api/|mcp$|_next/|_vercel/|.*\\.[\\w]+$).*)", "/games/(.+\\.(?:html|htm|wasm|pck|data))"],
};
