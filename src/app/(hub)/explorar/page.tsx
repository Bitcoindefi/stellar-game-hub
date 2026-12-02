import type { Metadata } from "next";
import { Suspense } from "react";
import { CatalogBrowser } from "@/components/games/CatalogBrowser";
import { games } from "@/lib/games/catalog";

export const metadata: Metadata = {
  title: "Explorar juegos",
  description: `Buscá entre ${games.length} juegos web del ecosistema Stellar por nombre, género o si piden wallet.`,
  alternates: { canonical: "/explorar" },
};

export default function ExplorePage() {
  return (
    <div className="mx-auto max-w-7xl">
      <h1 className="marquee text-[clamp(2.25rem,8vw,3.5rem)]">Explorar</h1>
      <div className="mt-3">
        {/* El catálogo lee los filtros de la URL, que sólo existen en el pedido. */}
        <Suspense fallback={<p className="mt-6 text-sm text-muted">Cargando el catálogo…</p>}>
          <CatalogBrowser />
        </Suspense>
      </div>
    </div>
  );
}
