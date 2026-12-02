import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/Logo";

export const metadata: Metadata = {
  title: "No encontramos esa página",
  robots: { index: false },
};

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-center justify-center px-6 py-16 text-center">
      <Link href="/" aria-label="Stellar Game Hub, inicio">
        <Logo />
      </Link>
      <p className="score mt-10 text-7xl leading-none text-accent">404</p>
      <h1 className="marquee mt-3 text-4xl sm:text-5xl">Acá no hay ningún juego</h1>
      <p className="mt-3 max-w-sm text-muted">
        El link puede estar mal escrito, o el juego salió del catálogo. Todo lo que se puede jugar hoy está en la tienda.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link href="/" className="rounded-lg bg-accent px-6 py-3 font-bold text-accent-ink hover:brightness-95">
          Ir a la tienda
        </Link>
        <Link href="/explorar" className="rounded-lg bg-surface-2 px-6 py-3 font-semibold hover:bg-surface-3">
          Explorar juegos
        </Link>
      </div>
    </main>
  );
}
