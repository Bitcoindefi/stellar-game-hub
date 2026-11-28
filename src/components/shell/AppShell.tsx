"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Logo } from "@/components/Logo";
import { ConnectButton } from "@/components/auth/ConnectButton";
import { games } from "@/lib/games/catalog";

const NAV = [
  { href: "/", label: "Tienda", icon: IconStore },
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
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-line bg-bg px-4 py-6 md:flex">
        <Link href="/" className="mb-8 px-2">
          <Logo />
        </Link>
        <nav className="flex flex-col gap-1">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors ${
                isActive(pathname, href) ? "bg-surface-2 text-text" : "text-muted hover:bg-surface hover:text-text"
              }`}
            >
              <Icon />
              {label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto rounded-xl border border-line bg-surface p-4 text-xs text-muted">
          <p className="font-semibold text-text">Red: testnet</p>
          <p className="mt-1">Todo lo que pasa on-chain acá usa dinero de prueba.</p>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-line bg-bg/85 px-4 py-3 backdrop-blur md:px-8">
          <Link href="/" className="md:hidden" aria-label="Inicio">
            <Logo />
          </Link>
          <Search />
          <div className="ml-auto">
            <ConnectButton />
          </div>
        </header>
        <main className="flex-1 px-4 pb-24 pt-6 md:px-8 md:pb-12">{children}</main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-bg/95 backdrop-blur md:hidden">
        {NAV.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className={`flex flex-1 flex-col items-center gap-1 py-2.5 text-[11px] font-semibold ${
              isActive(pathname, href) ? "text-accent" : "text-muted"
            }`}
          >
            <Icon />
            {label}
          </Link>
        ))}
      </nav>
    </div>
  );
}

function Search() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [focused, setFocused] = useState(false);

  const results = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return [];
    return games.filter(
      (g) => g.title.toLowerCase().includes(term) || g.genres.some((x) => x.toLowerCase().includes(term)),
    );
  }, [q]);

  return (
    <div className="relative hidden w-full max-w-xs sm:block">
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setTimeout(() => setFocused(false), 120)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && results[0]) {
            router.push(`/games/${results[0].id}`);
            setQ("");
          }
        }}
        placeholder="Buscar juegos"
        aria-label="Buscar juegos"
        className="w-full rounded-full border border-transparent bg-surface-2 px-4 py-2 text-sm outline-none placeholder:text-faint focus:border-line"
      />
      {focused && q.trim() && (
        <div className="absolute left-0 right-0 top-full mt-2 overflow-hidden rounded-xl border border-line bg-surface shadow-2xl">
          {results.length === 0 ? (
            <p className="px-4 py-3 text-sm text-muted">No hay juegos con ese nombre.</p>
          ) : (
            results.map((g) => (
              <Link
                key={g.id}
                href={`/games/${g.id}`}
                onClick={() => setQ("")}
                className="flex items-center justify-between px-4 py-2.5 text-sm hover:bg-surface-2"
              >
                <span className="font-semibold">{g.title}</span>
                <span className="text-xs text-muted">{g.genres.join(" · ")}</span>
              </Link>
            ))
          )}
        </div>
      )}
    </div>
  );
}

function IconStore() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M4 7h16l-1.5 12.5a1.5 1.5 0 0 1-1.5 1.5H7a1.5 1.5 0 0 1-1.5-1.5L4 7Z" />
      <path d="M9 7V5a3 3 0 0 1 6 0v2" />
    </svg>
  );
}

function IconLibrary() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </svg>
  );
}

function IconProfile() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </svg>
  );
}
