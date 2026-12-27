"use client";

import { SectionHeader } from "@/components/games/GameCard";
import { useT } from "@/components/i18n/I18nProvider";
import { Link } from "@/components/i18n/Link";
import type { GameManifest } from "@/lib/games/types";
import { STUDIO_ON } from "@/lib/stellar/studio";
import { CommunityList } from "./CommunityList";

/**
 * La fila de la comunidad para la portada. `games` sale de `communityGames()`
 * (src/lib/studio/community.ts). Con la función apagada no muestra nada; sin
 * juegos todavía, invita a subir el primero.
 */
export function CommunityRow({ games }: { games: GameManifest[] }) {
  const t = useT().studio.row;
  if (!STUDIO_ON) return null;
  if (games.length === 0) {
    return (
      <section className="mt-14 md:mt-20">
        <SectionHeader title={t.title} />
        <p className="mt-2 text-muted">
          {t.empty}{" "}
          <Link href="/publicar" className="link">
            {t.publish}
          </Link>
        </p>
      </section>
    );
  }
  return (
    <section className="mt-14 md:mt-20">
      <SectionHeader title={t.title} subtitle={t.subtitle} href="/comunidad" hrefLabel={t.all} />
      <div>
        <CommunityList games={games.slice(0, 6)} />
      </div>
      <p className="mt-4 text-sm">
        <Link href="/publicar" className="link">
          {t.publish}
        </Link>
      </p>
    </section>
  );
}
