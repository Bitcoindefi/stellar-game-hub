"use client";

import { Logo } from "@/components/Logo";
import { useT } from "@/components/i18n/I18nProvider";
import { Link } from "@/components/i18n/Link";

/**
 * 404 de todo el sitio. Es de cliente porque `not-found` no recibe `params`:
 * el idioma sale del contexto que arma el layout.
 */
export default function NotFound() {
  const t = useT();
  return (
    <main className="cartulina flex min-h-dvh flex-col items-center justify-center px-6 py-16 text-center">
      <title>{`${t.notFound.metaTitle} | ${t.site.name}`}</title>
      <Link href="/" aria-label={t.nav.home}>
        <Logo />
      </Link>
      {/* Una ventana sin juego. */}
      <p className="ventana mt-10 grid aspect-video w-full max-w-sm place-items-center">
        <span className="cifra absolute inset-0 grid place-items-center bg-[#0f0f0f] text-[5.5rem] text-[#b7ace8]">404</span>
      </p>
      <h1 className="title mt-8 text-[2.5rem]">{t.notFound.title}</h1>
      <p className="mt-3 max-w-md text-muted">{t.notFound.body}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-2.5">
        <Link href="/" className="btn btn-primary">
          {t.notFound.store}
        </Link>
        <Link href="/explorar" className="btn btn-secondary">
          {t.notFound.explore}
        </Link>
      </div>
    </main>
  );
}
