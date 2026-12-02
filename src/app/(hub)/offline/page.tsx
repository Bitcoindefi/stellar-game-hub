import type { Metadata } from "next";
import Link from "next/link";
import { RetryButton } from "@/components/shell/RetryButton";

export const metadata: Metadata = {
  title: "Sin conexión",
  robots: { index: false },
};

/** Lo que muestra el service worker cuando no hay red ni copia de la página. */
export default function OfflinePage() {
  return (
    <div className="mx-auto max-w-xl rounded-(--radius-panel) border border-dashed border-line p-8 text-center sm:p-12">
      <h1 className="marquee text-4xl sm:text-5xl">Sin conexión</h1>
      <p className="mx-auto mt-3 max-w-sm text-muted">
        No hay internet. Los juegos corren desde sus propios sitios, así que necesitan conexión para abrir. Tu
        biblioteca y tu progreso siguen guardados en este dispositivo.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <RetryButton />
        <Link href="/library" className="rounded-lg bg-surface-2 px-6 py-3 font-semibold hover:bg-surface-3">
          Ver tu biblioteca
        </Link>
      </div>
    </div>
  );
}
