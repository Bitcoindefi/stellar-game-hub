"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useLang, useT } from "@/components/i18n/I18nProvider";
import { Link } from "@/components/i18n/Link";
import { GamePlayer } from "@/components/play/GamePlayer";
import { localize } from "@/lib/games/i18n";
import type { GameManifest } from "@/lib/games/types";
import { loadStatus, saveKey } from "@/lib/studio/client";
import { isSlug } from "@/lib/studio/listing-slug";

const subscribe = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};

/**
 * La vista privada de un juego en revisión. El nombre y la clave vienen después
 * del numeral de la dirección, así que no quedan en ningún registro de visitas.
 * Antes de abrirlo se dice que nadie lo revisó: el enlace puede llegarle a cualquiera.
 */
export function PreviewPlayer() {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash, () => null);
  const t = useT().studio.preview;
  const lang = useLang();
  const [found, setFound] = useState<{ hash: string; game: GameManifest | null } | null>(null);
  const [accepted, setAccepted] = useState<string | null>(null);

  useEffect(() => {
    if (hash === null) return;
    let cancelled = false;
    const [, slug, key] = /^#([a-z0-9-]+)\.([0-9a-f]{32})$/.exec(hash) ?? [];
    const look = !isSlug(slug)
      ? Promise.resolve(null)
      : loadStatus(null, { [slug]: key }).then(({ games }) => {
          // Quien abre el enlace en otro navegador se lo queda: sigue siendo su clave.
          if (games.length > 0) saveKey(slug, key);
          return games.find((g) => g.slug === slug)?.candidate?.preview ?? null;
        });
    look.catch(() => null).then((game) => !cancelled && setFound({ hash, game }));
    return () => {
      cancelled = true;
    };
  }, [hash]);

  if (!found || found.hash !== hash) return <div className="min-h-dvh bg-black" />;
  if (!found.game) {
    return (
      <main className="grid min-h-dvh place-items-center p-6 text-center">
        <div className="max-w-md">
          <h1 className="heading text-xl">{t.goneTitle}</h1>
          <p className="mt-2 text-muted">{t.goneBody}</p>
          <Link href="/estudio" className="btn btn-primary mt-5">
            {t.mine}
          </Link>
        </div>
      </main>
    );
  }
  const game = localize(found.game, lang);
  if (accepted !== hash) {
    return (
      <main className="grid min-h-dvh place-items-center p-6 text-center">
        <div className="max-w-md">
          <h1 className="heading text-xl">{t.warnTitle}</h1>
          <p className="mt-2 text-muted">{t.warnBody(game.title)}</p>
          <button type="button" className="btn btn-primary mt-5" onClick={() => setAccepted(hash)}>
            {t.warnPlay}
          </button>
        </div>
      </main>
    );
  }
  return <GamePlayer game={game} heading={t.heading(game.title)} exitHref="/estudio" exitLabel={t.mine} />;
}
