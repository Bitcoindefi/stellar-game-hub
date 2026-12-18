import type { NextConfig } from "next";
import { securityHeaderRules } from "./src/lib/security-headers";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Otros ecosistemas pasó a ser "Otras cadenas", dentro de la sección Web3.
  // La ruta vieja redirige para siempre, con y sin prefijo de idioma.
  async redirects() {
    return [
      { source: "/:lang(es|en)/otros-ecosistemas", destination: "/:lang/web3/otras-cadenas", permanent: true },
      { source: "/otros-ecosistemas", destination: "/web3/otras-cadenas", permanent: true },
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
