import type { MetadataRoute } from "next";
import { SITE_NAME } from "@/lib/site";

// Manifiesto PWA: el launcher se instala como app y abre en standalone.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: SITE_NAME,
    short_name: "Game Hub",
    description: "Juegos web del ecosistema Stellar, listos para jugar en el navegador.",
    lang: "es",
    start_url: "/?source=pwa",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#0d0e1c",
    theme_color: "#0d0e1c",
    categories: ["games", "entertainment"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
    shortcuts: [
      { name: "Explorar juegos", short_name: "Explorar", url: "/explorar" },
      { name: "Tu biblioteca", short_name: "Biblioteca", url: "/library" },
    ],
  };
}
