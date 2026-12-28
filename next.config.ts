import type { NextConfig } from "next";
import { ORIGINS } from "./src/lib/games/frame-policy";
import { gamesHostRedirects } from "./src/lib/routing";
import { gamesSandboxRules, securityHeaderRules } from "./src/lib/security-headers";
import { SITE_URL } from "./src/lib/site";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Vercel devuelve la caché de compilación del build anterior, y una vez salió
  // con las páginas nuevas y la hoja de estilos vieja. En producción se compila
  // de cero: tarda un poco más y nunca mezcla dos versiones.
  experimental: { turbopackFileSystemCacheForBuild: false },
  // El servidor MCP y llms.txt leen la guía de recursos (src/lib/gamedev/guide.ts).
  outputFileTracingIncludes: {
    "/api/mcp": ["./docs/recursos-para-crear-juegos.md"],
    "/llms.txt": ["./docs/recursos-para-crear-juegos.md"],
  },
  async redirects() {
    return [
      // En el origen de juegos (un alias de este deploy) sólo hay builds y
      // SDK: todo lo demás va al hub, también la API y los internos de Next,
      // que el proxy no ve. Va primero. Ver src/lib/routing.ts.
      ...gamesHostRedirects(ORIGINS.gamesOrigin, SITE_URL),
      // Otros ecosistemas pasó a ser "Otras cadenas", dentro de la sección Web3.
      // La ruta vieja redirige para siempre, con y sin prefijo de idioma.
      { source: "/:lang(es|en)/otros-ecosistemas", destination: "/:lang/web3/otras-cadenas", permanent: true },
      { source: "/otros-ecosistemas", destination: "/web3/otras-cadenas", permanent: true },
      // /legal todavía no tiene índice: lleva a la página de bajas. Temporal,
      // para poder sumar un índice después sin caches viejos.
      { source: "/:lang(es|en)/legal", destination: "/:lang/legal/takedown", permanent: false },
    ];
  },
  // Los juegos de /games/ corren en un iframe sin allow-same-origin (origen
  // "null"), así que sus fuentes y fetch necesitan CORS. Son assets públicos y
  // estáticos. Su entrada es siempre un archivo (.../index.html): una carpeta
  // redirige y termina en el proxy de idioma.
  async headers() {
    const cors = [{ key: "Access-Control-Allow-Origin", value: "*" }];
    return [
      // nosniff, Referrer-Policy, Permissions-Policy y la CSP en Report-Only
      // (ver src/lib/security-headers.ts).
      ...securityHeaderRules({
        dev: process.env.NODE_ENV === "development",
        preview: process.env.VERCEL_ENV === "preview",
      }),
      // Sandbox obligatorio de los builds alojados: abiertos directo, como
      // página, corren con origen opaco y no con el del hub.
      ...gamesSandboxRules(),
      { source: "/games/:path*", headers: cors },
      { source: "/sdk/:path*", headers: cors },
      // El service worker no se cachea: una versión nueva tiene que llegar ya.
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        ],
      },
      // Las capturas cambian poco: un día de cache, y se revalidan por detrás.
      {
        source: "/screens/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      },
      {
        source: "/covers/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      },
      // Los tráilers, igual que las capturas.
      {
        source: "/trailers/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      },
      // El emblema de la marca, igual que las capturas.
      {
        source: "/brand/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
