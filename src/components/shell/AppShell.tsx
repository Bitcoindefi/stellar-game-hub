"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/Logo";
import { ConnectButton } from "@/components/auth/ConnectButton";
import { HeaderSearch } from "./HeaderSearch";

const NAV = [
  { href: "/", label: "Tienda", icon: IconStore },
  { href: "/explorar", label: "Explorar", icon: IconSearch },
  { href: "/library", label: "Biblioteca", icon: IconLibrary },
  { href: "/profile", label: "Perfil", icon: IconProfile },
];

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" || pathname.startsWith("/games") : pathname.startsWith(href);
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="flex min-h-dvh">
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-accent focus:px-4 focus:py-2 focus:font-bold focus:text-accent-ink"
      >
        Ir al contenido
      </a>

      <aside className="sticky top-0 hidden h-dvh w-56 shrink-0 flex-col border-r border-line px-3 py-5 md:flex">
        <Link href="/" className="mb-8 px-3">
          <Logo />
        </Link>
        <nav aria-label="Secciones" className="flex flex-col gap-1">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = isActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-[0.9375rem] font-semibold transition-colors ${
                  active ? "bg-surface-2 text-text" : "text-muted hover:bg-surface hover:text-text"
                }`}
              >
                <Icon />
                {label}
              </Link>
            );
          })}
        </nav>
        <p className="mt-auto px-3 text-[0.8125rem] leading-snug text-faint">
          <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-ok align-middle" aria-hidden="true" />
          Red de prueba (testnet). Nada de lo que pasa acá usa dinero real.
        </p>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-[3.75rem] items-center gap-3 border-b border-line bg-bg/90 px-4 backdrop-blur md:h-[4.25rem] md:px-8">
          <Link href="/" className="md:hidden" aria-label="Stellar Game Hub, inicio">
            <Logo />
          </Link>
          <HeaderSearch />
          <div className="ml-auto">
            <ConnectButton />
          </div>
        </header>
        <main id="contenido" className="flex-1 px-4 pb-28 pt-5 md:px-8 md:pb-16 md:pt-7">
          {children}
        </main>
      </div>

      <nav
        aria-label="Secciones"
        className="pb-safe fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-bg/95 backdrop-blur md:hidden"
      >
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[0.6875rem] font-semibold ${
                active ? "text-accent" : "text-muted"
              }`}
            >
              <Icon />
              {label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

const iconProps = {
  width: 20,
  height: 20,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

function IconStore() {
  return (
    <svg {...iconProps}>
      <path d="M4 7h16l-1.5 12.5a1.5 1.5 0 0 1-1.5 1.5H7a1.5 1.5 0 0 1-1.5-1.5L4 7Z" />
      <path d="M9 7V5a3 3 0 0 1 6 0v2" />
    </svg>
  );
}

function IconSearch() {
  return (
    <svg {...iconProps}>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}

function IconLibrary() {
  return (
    <svg {...iconProps}>
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </svg>
  );
}

function IconProfile() {
  return (
    <svg {...iconProps}>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </svg>
  );
}
