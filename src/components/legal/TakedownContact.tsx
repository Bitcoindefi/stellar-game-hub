"use client";

import { useSearchParams } from "next/navigation";
import { useLang, useT } from "@/components/i18n/I18nProvider";
import { getGame } from "@/lib/games/catalog";
import { localize } from "@/lib/games/i18n";
import { SITE_URL } from "@/lib/site";
import { communitySlug } from "@/lib/studio/ids";

const REPO = "https://github.com/Bitcoindefi/stellar-game-hub";

/**
 * A dónde se manda un aviso. Con `NEXT_PUBLIC_TAKEDOWN_EMAIL`, un mail; sin
 * esa variable, un issue de GitHub (público: el texto lo advierte). Los dos
 * salen con el asunto y una plantilla de lo que tiene que decir el aviso.
 */
function contactAddress() {
  const email = process.env.NEXT_PUBLIC_TAKEDOWN_EMAIL?.trim();
  return email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

export function ContactButton({ gameId }: { gameId: string | null }) {
  const t = useT().takedown;
  const lang = useLang();
  const base = gameId ? getGame(gameId) : undefined;
  // Uno de la comunidad no está en el catálogo: se nombra por su id, que va en la dirección de su ficha.
  const community = !base && gameId && communitySlug(gameId) ? gameId : null;
  const title = base ? localize(base, lang).title : community;
  const subject = title ? t.subject(title) : t.subjectGeneric;
  const body = t.template(base || community ? `${SITE_URL}/${lang}/games/${base?.id ?? community}` : "");
  const email = contactAddress();
  const href = email
    ? `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
    : `${REPO}/issues/new?title=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  return (
    <div className="mt-4">
      {title && <p className="mb-3 text-[0.9375rem]">{t.forGame(title)}</p>}
      <a href={href} target={email ? undefined : "_blank"} rel="noreferrer" className="btn btn-primary btn-lg">
        {email ? t.sendEmail : t.sendIssue}
      </a>
      <p className="mt-3 max-w-[60ch] text-sm text-muted">{email ? t.emailNote(email) : t.issueWarn}</p>
    </div>
  );
}

/** El botón, con el juego que viene en `?juego=<id>` (desde una ficha o el launcher). */
export function TakedownContact() {
  const id = useSearchParams().get("juego");
  return <ContactButton gameId={id} />;
}
