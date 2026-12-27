"use client";

import { usePathname } from "next/navigation";
import { Logo } from "@/components/Logo";
import { ConnectButton } from "@/components/auth/ConnectButton";
import { CoverArt } from "@/components/games/CoverArt";
import { useRecentGames } from "@/components/games/ContinuePlaying";
import { useLang, useT } from "@/components/i18n/I18nProvider";
import { LanguageSwitch } from "@/components/i18n/LanguageSwitch";
import { Link } from "@/components/i18n/Link";
import { dailyGame } from "@/lib/daily/game";
import { SimulatedNotice } from "@/components/daily/Simulated";
import { getGame } from "@/lib/games/catalog";
import { localize } from "@/lib/games/i18n";
import { isOtherChain, section } from "@/lib/games/labels";
import type { GameManifest } from "@/lib/games/types";
import { splitLocale } from "@/lib/i18n/config";
import { HeaderSearch } from "./HeaderSearch";

/**
 * Qué entrada de la navegación queda marcada. La ficha y el launcher de un
 * juego cuentan como su sección: Descubrir para "Juegos", Stellar u Otras
 * cadenas para Web3.
 */
function activeHref(path: string, game: GameManifest | undefined): string {
  if (game) return section(game) === "juegos" ? "/" : isOtherChain(game) ? "/web3/otras-cadenas" : "/web3";
  if (path.startsWith("/web3/otras-cadenas")) return "/web3/otras-cadenas";
  for (const href of ["/desafio", "/web3", "/explorar", "/library", "/ranking", "/profile", "/modelos", "/recursos"]) {
    if (path.startsWith(href)) return href;
  }
  return path === "/" ? "/" : "";
}

/**
 * El marco del launcher. En escritorio: barra lateral con las secciones y el
 * acceso rápido a lo último que se jugó, y barra superior con la búsqueda y
 * las pestañas de la tienda. En celular: una barra superior de app (con
 * "volver" en la ficha de un juego) y las pestañas abajo.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const t = useT();
  const lang = useLang();
  const [, path] = splitLocale(usePathname());

  // En la ficha de un juego, la barra del celular es "volver + título".
  const openGame = path.startsWith("/games/") ? getGame(decodeURIComponent(path.split("/")[2] ?? "")) : undefined;
  const active = activeHref(path, openGame);
  const inWeb3 = active.startsWith("/web3");

  // Dos grupos, como dos estantes: "Juegos", lo general, y "Web3", lo que
  // toca una cadena. Cada juego está en uno solo.
  const groups = [
    {
      label: t.nav.groupGames,
      items: [
        { href: "/", label: t.nav.discover, icon: IconStore },
        { href: "/explorar", label: t.nav.browse, icon: IconSearch },
        ...(dailyGame ? [{ href: "/desafio", label: t.daily.name, icon: IconToday }] : []),
        { href: "/library", label: t.nav.library, icon: IconLibrary },
        { href: "/ranking", label: t.nav.ranking, icon: IconRanking },
      ],
    },
    {
      label: t.nav.groupWeb3,
      items: [
        { href: "/web3", label: t.nav.stellar, icon: IconChain },
        { href: "/web3/otras-cadenas", label: t.nav.otherChains, icon: IconGlobe },
      ],
    },
    { label: t.nav.account, items: [{ href: "/profile", label: t.nav.profile, icon: IconProfile }] },
    {
      label: t.nav.creators,
      items: [
        { href: "/modelos", label: t.nav.models, icon: IconCube },
        { href: "/recursos", label: t.nav.resources, icon: IconBook },
      ],
    },
  ];
  // `short`: la etiqueta de abajo del ícono, si el nombre entero no entra.
  const mobile: { href: string; label: string; short?: string; icon: () => React.ReactNode; on: boolean }[] = [
    { href: "/", label: t.nav.discover, icon: IconStore, on: active === "/" || active === "/desafio" },
    { href: "/explorar", label: t.nav.browse, icon: IconSearch, on: active === "/explorar" },
    { href: "/library", label: t.nav.library, icon: IconLibrary, on: active === "/library" },
    { href: "/ranking", label: t.nav.ranking, short: t.nav.rankingShort, icon: IconRanking, on: active === "/ranking" },
    { href: "/web3", label: t.nav.groupWeb3, icon: IconChain, on: inWeb3 },
    { href: "/profile", label: t.nav.profile, icon: IconProfile, on: active === "/profile" },
  ];
  // Las pestañas de arriba siguen a la sección que se está mirando.
  const tabs = inWeb3
    ? [
        { href: "/web3", label: t.nav.stellar },
        { href: "/web3/otras-cadenas", label: t.nav.otherChains },
      ]
    : [
        { href: "/", label: t.nav.discover },
        { href: "/explorar", label: t.nav.browse },
      ];

  return (
    <div className="flex min-h-dvh">
      <a href="#contenido" className="btn btn-primary sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50">
        {t.nav.skip}
      </a>

      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col bg-surface md:flex">
        <Link href="/" className="flex h-16 items-center px-5" aria-label={t.nav.home}>
          <Logo />
        </Link>
        <div className="no-scrollbar min-h-0 overflow-y-auto">
          {groups.map((group, i) => (
            <nav key={group.label} aria-label={group.label} className={`px-3 ${i === 0 ? "mt-1" : "mt-5"}`}>
              <p className="px-3 pb-1.5 text-[0.8125rem] text-faint">{group.label}</p>
              <ul className="flex flex-col gap-0.5">
                {group.items.map(({ href, label, icon: Icon }) => (
                  <li key={href}>
                    <Link
                      href={href}
                      aria-current={active === href ? "page" : undefined}
                      className={`flex h-10 items-center gap-3 rounded-(--radius-screen) px-3 text-[0.9375rem] ${
                        active === href ? "bg-surface-3 text-text" : "text-muted hover:bg-surface-2 hover:text-text"
                      }`}
                    >
                      <Icon />
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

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
            <Link
              href={active === "/" ? "/" : active}
              className="-ml-2 flex min-w-0 items-center gap-1 py-2 pr-2 md:hidden"
              aria-label={`${t.nav.back}: ${active === "/" ? t.nav.store : active === "/web3" ? t.nav.stellarWeb3 : t.nav.otherChains}`}
            >
              <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
                <path d="M15 5l-7 7 7 7" />
              </svg>
              <span className="truncate text-base font-semibold">{localize(openGame, lang).title}</span>
            </Link>
          ) : (
            <Link href="/" className="md:hidden" aria-label={t.nav.home}>
              <Logo />
            </Link>
          )}
          <HeaderSearch />
          <nav aria-label={inWeb3 ? t.nav.groupWeb3 : t.nav.groupGames} className="hidden h-full items-center gap-7 md:flex">
            {tabs.map((tab) => (
              <Link key={tab.href} href={tab.href} className="tab" aria-current={active === tab.href ? "page" : undefined}>
                {tab.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex shrink-0 items-center gap-1">
            <div className="md:hidden">
              <LanguageSwitch compact />
            </div>
            <ConnectButton />
          </div>
        </header>
        <SimulatedNotice className="sticky top-14 z-20 md:top-16" />
        {/*
          Celular: en Web3, las dos pestañas (Stellar y Otras cadenas) van
          debajo de la barra, porque las de arriba sólo entran en escritorio.
        */}
        {inWeb3 && !openGame && (
          <nav aria-label={t.nav.groupWeb3} className="flex gap-2 px-4 pb-1 pt-1 md:hidden">
            {tabs.map((tab) => (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={active === tab.href ? "page" : undefined}
                className={`flex h-9 flex-1 items-center justify-center rounded-full border text-sm ${
                  active === tab.href ? "border-text bg-surface-3 text-text" : "border-line text-muted"
                }`}
              >
                {tab.label}
              </Link>
            ))}
          </nav>
        )}
        <main id="contenido" className="flex-1 px-4 pb-24 pt-2 md:px-8 md:pb-16 md:pt-4">
          {children}
          {/* La tienda ya los tiene en su propio pie. */}
          {path !== "/" && (
            <footer className="mx-auto mt-16 flex max-w-[90rem] flex-wrap gap-x-5 gap-y-1 border-t border-line pt-5 text-[0.8125rem] text-muted">
              <Link href="/creditos" className="hover:text-text">
                {t.home.legalCredits}
              </Link>
              <Link href="/legal/takedown" className="hover:text-text">
                {t.home.legalTakedown}
              </Link>
            </footer>
          )}
        </main>
      </div>

      <nav aria-label={t.nav.sections} className="pb-safe fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-bg md:hidden">
        {mobile.map(({ href, label, short, icon: Icon, on }) => (
          <Link
            key={href}
            href={href}
            aria-current={on ? "page" : undefined}
            aria-label={short ? label : undefined}
            className={`flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[0.625rem] ${on ? "text-text" : "text-faint"}`}
          >
            <Icon />
            <span className="max-w-full truncate px-0.5">{short ?? label}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}

/** Lo último que jugó, a un clic del launcher. */
function QuickLaunch() {
  const t = useT();
  const lang = useLang();
  const { recent } = useRecentGames(5);
  if (recent.length === 0) return null;

  return (
    <div className="mt-6 min-h-0 px-3">
      <p className="px-3 pb-2 text-[0.8125rem] text-faint">{t.nav.quickLaunch}</p>
      <ul className="flex flex-col gap-0.5">
        {recent.map((game) => localize(game, lang)).map((g) => (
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

/** Un calendario con el día marcado. */
function IconToday() {
  return (
    <svg {...iconProps}>
      <rect x="4" y="5" width="16" height="15" rx="2" />
      <path d="M4 10h16M8 3v4M16 3v4M9.5 15l2 2 3.5-3.5" />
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

/** Dos eslabones: lo que usa una cadena. */
function IconChain() {
  return (
    <svg {...iconProps}>
      <path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1.2 1.2" />
      <path d="M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1.2-1.2" />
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

function IconBook() {
  return (
    <svg {...iconProps}>
      <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H18a1 1 0 0 1 1 1v13H6a2 2 0 0 0-2 2V5.5Z" />
      <path d="M6 18a2 2 0 0 0-2 2M8 8h7M8 11h7" />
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
