import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Los juegos corren en un iframe sin allow-same-origin (origen "null"), así
  // que sus fuentes y fetch necesitan CORS. Son assets públicos y estáticos.
  async headers() {
    const cors = [{ key: "Access-Control-Allow-Origin", value: "*" }];
    return [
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
