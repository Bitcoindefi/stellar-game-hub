"use client";

import { useLang, useT } from "@/components/i18n/I18nProvider";
import { Link } from "@/components/i18n/Link";

const REPO = "https://github.com/Bitcoindefi/stellar-game-hub";
/** La guía para sumar un juego, en el README de cada idioma. */
const ADD_GAME = { en: "#add-your-game", es: "/blob/main/README.es.md#cómo-sumar-un-juego" };

/** El pie: una base casi negra con el nombre a todo el ancho y los links que no son de todos los días. */
export function Footer() {
  const t = useT();
  const lang = useLang();
  const columns = [
    {
      title: t.ux.footer.play,
      links: [
        { href: "/explorar", label: t.ux.tabs.all },
        { href: "/web3", label: t.nav.stellarWeb3 },
        { href: "/web3/otras-cadenas", label: t.nav.otherChains },
      ],
    },
    {
      title: t.ux.footer.make,
      links: [
        { href: "/crear", label: t.ux.tabs.agent },
        { href: `${REPO}${ADD_GAME[lang]}`, label: t.ux.footer.addGame },
        { href: "/recursos", label: t.nav.resources },
        { href: "/modelos", label: t.nav.models },
        { href: "/jams", label: t.jams.title },
      ],
    },
    {
      title: t.ux.footer.small,
      links: [
        { href: "/creditos", label: t.home.legalCredits },
        { href: "/legal/takedown", label: t.home.legalTakedown },
        { href: REPO, label: t.ux.footer.source },
      ],
    },
  ];

  return (
    <footer className="bg-canto text-muted">
      <div className="mx-auto max-w-[92rem] px-4 pb-6 pt-10 md:px-8 md:pt-14">
        <div className="grid gap-x-10 gap-y-8 sm:grid-cols-3 lg:grid-cols-[repeat(3,minmax(0,1fr))_22rem]">
          {columns.map((column) => (
            <nav key={column.title} aria-label={column.title}>
              <p className="heading text-[1.0625rem] text-text">{column.title}</p>
              <ul className="mt-1.5">
                {column.links.map((link) => (
                  <li key={link.href}>
                    <FooterLink href={link.href}>{link.label}</FooterLink>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
          <p className="max-w-[44ch] text-[0.9375rem] sm:col-span-3 lg:col-span-1">{t.ux.footer.testnet}</p>
        </div>
        {/* El nombre, tan ancho como la página: el alto de la letra sale del ancho. */}
        <p aria-hidden="true" className="heading mt-10 select-none whitespace-nowrap text-[min(10.6vw,10rem)] leading-[0.8] text-bg md:mt-14">
          Stellar Game Hub
        </p>
      </div>
    </footer>
  );
}

function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  const className = "inline-flex min-h-11 items-center text-[0.9375rem] underline decoration-transparent decoration-2 underline-offset-4 hover:decoration-[#fdda24]";
  return href.startsWith("http") ? (
    <a href={href} target="_blank" rel="noreferrer" className={className}>
      {children}
    </a>
  ) : (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
}
