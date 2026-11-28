import { NextResponse, type NextRequest } from "next/server";
import { games } from "@/lib/games/catalog";

/**
 * Ids fuera del catálogo -> 404 real.
 *
 * Con Cache Components no existe `dynamicParams = false`, y un notFound()
 * dentro de una página con prerender parcial llega cuando el shell ya salió
 * con status 200. Acá se corta antes de renderizar: se reescribe a una ruta
 * que no existe y Next responde su página 404 con status 404.
 */
const known = new Set(games.map((g) => g.id));

export function proxy(request: NextRequest) {
  const id = request.nextUrl.pathname.split("/")[2];
  if (id && !known.has(decodeURIComponent(id))) {
    return NextResponse.rewrite(new URL("/_juego-inexistente", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/games/:id", "/play/:id"],
};
