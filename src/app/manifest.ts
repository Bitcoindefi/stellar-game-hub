import type { MetadataRoute } from "next";

// Manifiesto PWA: el launcher se instala como app y abre en standalone.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Stellar Game Hub",
    short_name: "Game Hub",
    description: "Launcher de juegos web sobre Stellar.",
    start_url: "/",
    display: "standalone",
    background_color: "#0b0b0d",
    theme_color: "#0b0b0d",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
  };
}
