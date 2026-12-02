import type { MetadataRoute } from "next";
import { SITE_NAME } from "@/lib/site";

// Manifiesto PWA: el launcher se instala como app y abre en standalone.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: SITE_NAME,
    short_name: "Game Hub",
    // El manifiesto es uno solo para los dos idiomas: va en inglés, y las URLs
    // sin prefijo redirigen al idioma de cada jugador.
    description: "Web games from the Stellar ecosystem, ready to play in your browser.",
    start_url: "/?source=pwa",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#0b0b0c",
    theme_color: "#0b0b0c",
    categories: ["games", "entertainment"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
    shortcuts: [
      { name: "Browse games", short_name: "Browse", url: "/explorar" },
      { name: "Library", short_name: "Library", url: "/library" },
    ],
  };
}
