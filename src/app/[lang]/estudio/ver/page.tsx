import type { Metadata } from "next";
import { PreviewPlayer } from "@/components/studio/PreviewPlayer";
import { getDictionary } from "@/lib/i18n";
import { isLocale } from "@/lib/i18n/config";

export async function generateMetadata({ params }: PageProps<"/[lang]/estudio/ver">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  return { title: getDictionary(lang).studio.preview.metaTitle, robots: { index: false, follow: false } };
}

/** La vista privada de un juego en revisión, para su autor y para quien lo revisa. */
export default function PreviewPage() {
  return <PreviewPlayer />;
}
