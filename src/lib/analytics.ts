import { SITE_URL } from "@/lib/site";

/**
 * Cuántas veces se abre cada juego, con las visitas de Vercel Web Analytics.
 * Cada apertura es una página, `/es/play/<id>`, así que alcanza con contar
 * visitas: no hay eventos propios, que además no entran en el plan gratuito.
 *
 * Vercel sirve el script recién cuando se prende Web Analytics en el proyecto
 * y se vuelve a publicar. No usa cookies. De cada visita guarda la dirección, la
 * hora, de dónde vino, el país y la ciudad aproximados, y el tipo de equipo.
 */
export const ANALYTICS_SRC = "/_vercel/insights/script.js";

type Visit = { type: string; url: string };
type Privacy = { globalPrivacyControl?: boolean; doNotTrack?: string | null };

/** Sólo en el sitio publicado: ni en local ni en las versiones de prueba. */
export function measures(hostname: string): boolean {
  return hostname === new URL(SITE_URL).hostname;
}

/**
 * Lo que sale de cada visita: la página y nada más. Lo que sigue a `?` o `#`
 * se saca siempre, porque ahí van búsquedas, repeticiones y códigos. Quien pide
 * en su navegador que no lo sigan, no se cuenta.
 */
export function visitToSend<T extends Visit>(visit: T, privacy: Privacy): T | null {
  if (privacy.globalPrivacyControl || privacy.doNotTrack === "1") return null;
  const { origin, pathname } = new URL(visit.url);
  return { ...visit, url: `${origin}${pathname}` };
}
