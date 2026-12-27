"use client";

import { useT } from "@/components/i18n/I18nProvider";
import { Link } from "@/components/i18n/Link";
import { IconCreate } from "@/components/shell/icons";
import { CREATE_HREF } from "@/components/shell/nav";

/** Una ventana sin juego: el lugar del tuyo. */
export function YourGameHere() {
  const t = useT().ux.home;
  return (
    <Link href={CREATE_HREF} className="group block rounded-(--radius-screen)">
      <span className="ventana grid aspect-video place-items-center bg-[#0f0f0f]">
        <span className="heading flex flex-col items-center gap-2 text-center text-[1.375rem] text-[#b7ace8] group-hover:text-[#fdda24]">
          <IconCreate />
          {t.yours}
        </span>
      </span>
      <span className="heading mt-3 block text-[1.1875rem]">{t.yoursTitle}</span>
      <span className="mt-1 line-clamp-2 text-[0.9375rem] leading-snug text-muted">{t.yoursBody}</span>
    </Link>
  );
}
