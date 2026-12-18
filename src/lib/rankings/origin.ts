import { ORIGINS, type OriginConfig } from "../games/frame-policy";

export type ScoreRequest = {
  /** El header Origin, o null si no vino (un script del servidor, curl). */
  origin: string | null;
  /** El header Host. */
  host: string | null;
  /** El origen de la URL del pedido (en Vercel sigue al Host). */
  requestOrigin: string;
};

function hostOf(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url).host;
  } catch {
    return null;
  }
}

/**
 * Si se acepta un puntaje. Sólo desde las páginas del hub: otro sitio no
 * puede anotar puntajes con el navegador de un visitante.
 *
 * Los builds alojados corren con allow-same-origin en el origen de juegos.
 * Si ese origen es un alias de este deploy, un pedido desde ahí tiene Origin
 * igual a su propio origen, así que "mismo origen" no alcanza:
 *  - un pedido al host del origen de juegos se rechaza siempre;
 *  - un Origin que es un origen de juegos se rechaza siempre;
 *  - el resto vale si es el mismo origen del pedido (por su URL o por el
 *    header Host, que en local no siempre coinciden) o un origen conocido del
 *    hub (producción, previews, NEXT_PUBLIC_HUB_ORIGINS).
 * Sin Origin (scripts del servidor, el chequeo semanal) se acepta, como antes:
 * los navegadores siempre lo mandan en un POST.
 */
export function scorePostAllowed(req: ScoreRequest, config: OriginConfig = ORIGINS): boolean {
  const gamesHosts = new Set([config.gamesOrigin, ...config.gamesOrigins].map(hostOf).filter((h): h is string => h !== null));
  if (req.host && gamesHosts.has(req.host)) return false;
  if (req.origin === null) return true;
  if (config.gamesOrigins.includes(req.origin) || req.origin === config.gamesOrigin) return false;
  const sameHost = req.host !== null && hostOf(req.origin) === req.host;
  return req.origin === req.requestOrigin || sameHost || config.hubOrigins.includes(req.origin);
}
