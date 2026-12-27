import type { Metadata } from "next";
import { Suspense } from "react";
import { ReplayPlayer } from "@/components/daily/ReplayPlayer";
import { getDictionary } from "@/lib/i18n";
import { isLocale } from "@/lib/i18n/config";

export async function generateMetadata({ params }: PageProps<"/[lang]/desafio/ver">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return { title: getDictionary(lang).daily.replayTitle, robots: { index: false } };
}

/** La repetición de una partida verificada. Cuál es sale de la URL, que sólo existe en el pedido. */
export default async function ReplayPage({ params }: PageProps<"/[lang]/desafio/ver">) {
  const { lang } = await params;
  if (!isLocale(lang)) return null;
  return (
    <Suspense fallback={<div className="min-h-dvh bg-black" />}>
      <ReplayPlayer />
    </Suspense>
  );
}
