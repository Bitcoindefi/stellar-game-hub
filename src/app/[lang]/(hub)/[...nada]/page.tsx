import { notFound } from "next/navigation";

/**
 * Cualquier dirección que no existe, adentro del marco del hub: sin esto, Next
 * muestra su página 404 pelada, sin idioma y sin cómo volver.
 */
export function generateStaticParams() {
  // Cache Components pide al menos uno.
  return [{ nada: ["_"] }];
}

export default function NowherePage() {
  notFound();
}
