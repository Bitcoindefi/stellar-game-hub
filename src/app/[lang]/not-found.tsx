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
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 py-16 text-center">
      <title>{`${t.notFound.metaTitle} | ${t.site.name}`}</title>
      <Link href="/" aria-label={t.nav.home}>
        <Logo />
      </Link>
      <p className="score mt-10 text-sm text-muted">404</p>
      <h1 className="title mt-2 text-2xl sm:text-3xl">{t.notFound.title}</h1>
      <p className="mt-2 text-muted">{t.notFound.body}</p>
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
