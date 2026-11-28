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
