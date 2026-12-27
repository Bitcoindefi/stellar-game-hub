/**
 * Los topes de los juegos de la comunidad. Salen de lo que da gratis Vercel
 * (plan Hobby, leído el 2026-12-27) y no de lo que podría pesar un juego:
 *
 *  - Blob: 1 GB guardado, 2.000 escrituras y 10.000 lecturas por mes. Si se
 *    pasa, Blob deja de andar 30 días para todo el hub, también los rankings y
 *    la lista de bajas. Por eso un juego se sube como un solo archivo (una
 *    escritura) y no como quinientos, y por eso hay un tope por mes.
 *  - La CDN no guarda respuestas de más de 10 MB: un archivo más grande se
 *    leería de Blob en cada partida. De ahí el tope por archivo.
 *
 * Las cuentas completas están en docs/community-games.md.
 */
export const MB = 1024 * 1024;

export const LIMITS = {
  /** El build, sin las imágenes ni el video de la ficha. */
  buildBytes: 25 * MB,
  fileBytes: 9 * MB,
  files: 500,

  images: 6,
  imageBytes: 1 * MB,
  videoBytes: 8 * MB,
  /** Todo lo de la ficha junto. */
  mediaBytes: 12 * MB,

  /** Lo que ocupan todos los juegos de la comunidad, publicados y en espera. */
  hubBytes: 600 * MB,
  /** Juegos esperando revisión, en todo el hub y por cuenta. */
  queue: 20,
  authorQueue: 2,
  authorGames: 5,
  /** Subidas por mes, en todo el hub y por cuenta. */
  monthUploads: 120,
  authorMonthUploads: 12,
  /** Denuncias por mes que se anotan solas (cada una es una escritura en Blob). */
  monthReports: 100,
} as const;

/** Una reserva sin archivo se suelta pasada esta hora. El permiso para subir vence siempre antes, también el de un reintento. */
export const RESERVATION_MS = 60 * 60_000;
export const TICKET_MS = 15 * 60_000;

/** Lo más que puede medir el paquete: el build, los archivos de la ficha y el índice. */
export const PACK_BYTES = LIMITS.buildBytes + LIMITS.mediaBytes + 1 * MB;
