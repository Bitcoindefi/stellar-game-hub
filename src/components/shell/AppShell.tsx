"use client";

import { usePathname } from "next/navigation";
import { Logo } from "@/components/Logo";
import { ConnectButton } from "@/components/auth/ConnectButton";
import { CoverArt } from "@/components/games/CoverArt";
import { useRecentGames } from "@/components/games/ContinuePlaying";
import { useT } from "@/components/i18n/I18nProvider";
import { LanguageSwitch } from "@/components/i18n/LanguageSwitch";
import { Link } from "@/components/i18n/Link";
import { getGame } from "@/lib/games/catalog";
import { splitLocale } from "@/lib/i18n/config";
import { HeaderSearch } from "./HeaderSearch";

function isActive(path: string, href: string) {
  return href === "/" ? path === "/" || path.startsWith("/games") : path.startsWith(href);
}

/**
 * El marco del launcher. En escritorio: barra lateral con las secciones y el
 * acceso rápido a lo último que se jugó, y barra superior con la búsqueda y
 * las pestañas de la tienda. En celular: una barra superior de app (con
 * "volver" en la ficha de un juego) y las pestañas abajo.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const t = useT();
  const [, path] = splitLocale(usePathname());

  const sidebar = [
    { href: "/", label: t.nav.store, icon: IconStore },
    { href: "/ranking", label: t.nav.ranking, icon: IconRanking },
    { href: "/library", label: t.nav.library, icon: IconLibrary },
    { href: "/profile", label: t.nav.profile, icon: IconProfile },
  ];
  const mobile = [
    { href: "/", label: t.nav.store, icon: IconStore },
    { href: "/explorar", label: t.nav.browse, icon: IconSearch },
    { href: "/ranking", label: t.nav.ranking, icon: IconRanking },
    { href: "/library", label: t.nav.library, icon: IconLibrary },
    { href: "/profile", label: t.nav.profile, icon: IconProfile },
  ];
  // En la barra lateral, "Tienda" cubre también Explorar: son sus dos pestañas.
  const storeActive = isActive(path, "/") || path.startsWith("/explorar");
  // En la ficha de un juego, la barra del celular es "volver + título".
  const openGame = path.startsWith("/games/") ? getGame(decodeURIComponent(path.split("/")[2] ?? "")) : undefined;

  return (
    <div className="flex min-h-dvh">
      <a href="#contenido" className="btn btn-primary sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50">
        {t.nav.skip}
      </a>

      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col bg-surface md:flex">
        <Link href="/" className="flex h-16 items-center px-5" aria-label={t.nav.home}>
          <Logo />
        </Link>
        <nav aria-label={t.nav.sections} className="flex flex-col gap-0.5 px-3">
          {sidebar.map(({ href, label, icon: Icon }) => {
            const active = href === "/" ? storeActive : isActive(path, href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex h-11 items-center gap-3 rounded-(--radius-screen) px-3 text-[0.9375rem] ${
                  active ? "bg-surface-3 text-text" : "text-muted hover:bg-surface-2 hover:text-text"
                }`}
              >
                <Icon />
                {label}
              </Link>
            );
          })}
        </nav>

        <nav aria-label={t.nav.beyond} className="mt-6 px-3">
          <p className="px-3 pb-2 text-[0.8125rem] text-faint">{t.nav.beyond}</p>
          <Link
            href="/otros-ecosistemas"
            aria-current={path.startsWith("/otros-ecosistemas") ? "page" : undefined}
            className={`flex h-11 items-center gap-3 rounded-(--radius-screen) px-3 text-[0.9375rem] ${
              path.startsWith("/otros-ecosistemas") ? "bg-surface-3 text-text" : "text-muted hover:bg-surface-2 hover:text-text"
            }`}
          >
            <IconGlobe />
            {t.nav.otherEcosystems}
          </Link>
        </nav>

        <nav aria-label={t.nav.creators} className="mt-6 px-3">
          <p className="px-3 pb-2 text-[0.8125rem] text-faint">{t.nav.creators}</p>
          <Link
            href="/modelos"
            aria-current={path.startsWith("/modelos") ? "page" : undefined}
            className={`flex h-11 items-center gap-3 rounded-(--radius-screen) px-3 text-[0.9375rem] ${
              path.startsWith("/modelos") ? "bg-surface-3 text-text" : "text-muted hover:bg-surface-2 hover:text-text"
            }`}
          >
            <IconCube />
            {t.nav.models}
          </Link>
        </nav>

        <QuickLaunch />

        <div className="mt-auto flex items-center justify-between gap-2 border-t border-line px-3 py-3">
          <p className="flex items-center gap-2 px-2 text-[0.8125rem] text-muted" title={t.nav.testnetNote}>
            <span className="h-1.5 w-1.5 rounded-full bg-ok" aria-hidden="true" />
            {t.nav.testnet}
            <span className="sr-only">: {t.nav.testnetNote}</span>
          </p>
          <LanguageSwitch />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-5 bg-bg px-4 md:h-16 md:px-8">
          {openGame ? (
            <Link href="/" className="-ml-2 flex min-w-0 items-center gap-1 py-2 pr-2 md:hidden" aria-label={`${t.nav.back}: ${t.nav.store}`}>
              <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
                <path d="M15 5l-7 7 7 7" />
              </svg>
              <span className="truncate text-base font-semibold">{openGame.title}</span>
            </Link>
          ) : (
            <Link href="/" className="md:hidden" aria-label={t.nav.home}>
              <Logo />
            </Link>
          )}
          <HeaderSearch />
          <nav aria-label={t.nav.store} className="hidden h-full items-center gap-7 md:flex">
            <Link href="/" className="tab" aria-current={isActive(path, "/") ? "page" : undefined}>
              {t.nav.discover}
            </Link>
            <Link href="/explorar" className="tab" aria-current={path.startsWith("/explorar") ? "page" : undefined}>
              {t.nav.browse}
            </Link>
          </nav>
          <div className="ml-auto flex shrink-0 items-center gap-1">
            <div className="md:hidden">
              <LanguageSwitch compact />
            </div>
            <ConnectButton />
          </div>
        </header>
        <main id="contenido" className="flex-1 px-4 pb-24 pt-2 md:px-8 md:pb-16 md:pt-4">
          {children}
        </main>
      </div>

      <nav aria-label={t.nav.sections} className="pb-safe fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-bg md:hidden">
        {mobile.map(({ href, label, icon: Icon }) => {
          const active = isActive(path, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-14 flex-1 flex-col items-center justify-center gap-1 text-[0.6875rem] ${active ? "text-text" : "text-faint"}`}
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

/** Lo último que jugó, a un clic del launcher. */
function QuickLaunch() {
  const t = useT();
  const { recent } = useRecentGames(5);
  if (recent.length === 0) return null;

  return (
    <div className="mt-6 min-h-0 px-3">
      <p className="px-3 pb-2 text-[0.8125rem] text-faint">{t.nav.quickLaunch}</p>
      <ul className="flex flex-col gap-0.5">
        {recent.map((g) => (
          <li key={g.id}>
            <Link
              href={`/play/${g.id}`}
              title={t.common.playGame(g.title)}
              className="flex h-11 items-center gap-3 rounded-(--radius-screen) px-3 text-sm text-muted hover:bg-surface-2 hover:text-text"
            >
              <span className="h-7 w-7 shrink-0 overflow-hidden rounded-[6px] bg-surface-3">
                <CoverArt game={g} shape="tall" alt="" />
              </span>
              <span className="truncate">{g.title}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

const iconProps = {
  width: 20,
  height: 20,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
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

function IconRanking() {
  return (
    <svg {...iconProps}>
      <path d="M5 20V11M12 20V4M19 20v-6" />
    </svg>
  );
}

function IconGlobe() {
  return (
    <svg {...iconProps}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17M12 3.5c2.5 2.6 2.5 14.4 0 17M12 3.5c-2.5 2.6-2.5 14.4 0 17" />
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

function IconCube() {
  return (
    <svg {...iconProps}>
      <path d="M12 3 4 7.5v9L12 21l8-4.5v-9L12 3Z" />
      <path d="M4 7.5 12 12l8-4.5" />
      <path d="M12 12v9" />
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
