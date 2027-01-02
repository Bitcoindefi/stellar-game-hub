"use client";

import { usePathname } from "next/navigation";
import { Logo } from "@/components/Logo";
import { ConnectButton } from "@/components/auth/ConnectButton";
import { SimulatedNotice } from "@/components/daily/Simulated";
import { useLang, useT } from "@/components/i18n/I18nProvider";
import { LanguageSwitch } from "@/components/i18n/LanguageSwitch";
import { Link } from "@/components/i18n/Link";
import { getGame } from "@/lib/games/catalog";
import { localize } from "@/lib/games/i18n";
import { splitLocale } from "@/lib/i18n/config";
import { Footer } from "./Footer";
import { HeaderSearch } from "./HeaderSearch";
import { IconBack, IconSearch } from "./icons";
import { communityGameIn, NAV, TABS, whereAmI } from "./nav";

/** En el celular las pestañas no entran todas: la elegida se corre hasta quedar a la vista. */
function bringIntoRail(tab: HTMLElement | null) {
  const rail = tab?.closest("ul");
  if (tab && rail) rail.scrollLeft += tab.getBoundingClientRect().left - rail.getBoundingClientRect().left - 16;
}

/**
 * El marco del hub: una barra arriba y nada a los costados, para que el ancho
 * sea de los juegos. En el celular, las mismas entradas van abajo, al alcance
 * del pulgar, y en la ficha de un juego la marca deja su lugar a "volver".
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const t = useT();
  const lang = useLang();
  const [, path] = splitLocale(usePathname());

  const openGame = path.startsWith("/games/") ? getGame(decodeURIComponent(path.split("/")[2] ?? "")) : undefined;
  const { key, tab } = whereAmI(path, openGame);
  /** La ficha de un juego: sin pestañas, y en el celular con "volver" en lugar de la marca. */
  const onGame = openGame !== undefined || communityGameIn(path) !== null;
  const tabs = key && tab && !onGame ? TABS[key] : undefined;
  /** Con más de tres, un poco más chicas: tienen que entrar todas sin deslizar. */
  const many = (tabs?.length ?? 0) > 3;
  const back = onGame && tab ? { href: tab, label: TABS.games!.find((x) => x.href === tab)?.label(t) ?? t.ux.nav.games } : null;

  return (
    <div className="cartulina flex min-h-dvh flex-col overflow-x-clip">
      <a href="#contenido" className="btn btn-secondary sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50">
        {t.nav.skip}
      </a>

      <header className="sticky top-0 z-30 bg-bg">
        <div className="mx-auto flex h-14 max-w-[92rem] items-center gap-1 px-4 md:h-16 md:gap-2 md:px-8">
          {back ? (
            <Link href={back.href} className="-ml-2 flex min-h-11 min-w-0 items-center gap-1 pr-2 md:hidden" aria-label={`${t.nav.back}: ${back.label}`}>
              <IconBack />
              <span className="heading truncate pt-0.5 text-[1.0625rem]">{openGame ? localize(openGame, lang).title : back.label}</span>
            </Link>
          ) : null}
          <Link href="/" aria-label={t.nav.home} className={`mr-3 flex min-h-11 shrink-0 items-center lg:mr-6 ${back ? "max-md:hidden" : ""}`}>
            <span className="lg:hidden">
              <Logo compact />
            </span>
            <span className="hidden lg:block">
              <Logo />
            </span>
          </Link>

          <nav aria-label={t.nav.sections} className="hidden items-center gap-0.5 md:flex">
            {NAV.map((item) => (
              <Link key={item.key} href={item.href} aria-current={key === item.key ? "page" : undefined} className="tab max-lg:px-3">
                {t.ux.nav[item.key]}
              </Link>
            ))}
          </nav>

          <div className="ml-auto flex shrink-0 items-center gap-1 md:gap-2">
            <HeaderSearch />
            <Link href="/explorar" aria-label={t.search.placeholder} className="btn btn-ghost btn-icon xl:hidden">
              <IconSearch />
            </Link>
            <LanguageSwitch compact />
            <ConnectButton />
          </div>
        </div>
      </header>
      <SimulatedNotice className="sticky top-14 z-20 md:top-16" />

      {tabs && (
        // Las pestañas son el título de la página, a tamaño de título: la elegida en tinta y las otras apenas marcadas.
        <nav aria-label={t.ux.nav[key!]} className="mx-auto w-full max-w-[92rem] px-4 pt-4 md:px-8 md:pt-6">
          <ul className={`no-scrollbar -mx-4 flex gap-x-6 overflow-x-auto px-4 md:mx-0 md:px-0 ${many ? "md:gap-x-8" : "md:gap-x-10"}`}>
            {tabs.map((item) => (
              <li key={item.href} ref={tab === item.href ? bringIntoRail : undefined} className="shrink-0">
                <Link
                  href={item.href}
                  aria-current={tab === item.href ? "page" : undefined}
                  className={`title inline-flex min-h-11 items-center whitespace-nowrap text-[2.25rem] text-line-strong hover:text-text aria-[current=page]:text-text ${many ? "md:text-[clamp(1.75rem,3.75vw,3.5rem)]" : "md:text-[clamp(2.5rem,4.6vw,4rem)]"}`}
                >
                  {item.label(t)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}

      <main id="contenido" className="mx-auto w-full max-w-[92rem] flex-1 px-4 pb-16 pt-4 md:px-8 md:pb-24 md:pt-6">
        {children}
      </main>

      <Footer />

      <nav aria-label={t.nav.sections} className="pb-safe sticky bottom-0 z-30 bg-bg md:hidden">
        <ul className="flex px-1">
          {NAV.map(({ key: k, href, icon: Icon }) => (
            <li key={k} className="min-w-0 flex-1">
              <Link href={href} aria-current={key === k ? "page" : undefined} className="group flex min-h-[3.75rem] flex-col items-center justify-center gap-0.5 text-[0.75rem] font-semibold leading-none">
                <span className="grid h-7 w-12 place-items-center rounded-full group-aria-[current=page]:bg-on group-aria-[current=page]:text-on-ink">
                  <Icon />
                </span>
                <span className="max-w-full truncate px-0.5">{t.ux.nav[k]}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
