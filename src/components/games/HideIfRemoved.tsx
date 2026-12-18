"use client";

import { useRemovedGames } from "@/lib/takedowns/client";

/**
 * Para listas que se arman en el servidor: no muestra nada si el juego está
 * dado de baja (ver src/lib/takedowns/client.ts). No agrega ningún elemento,
 * así que puede envolver un `<li>` o un `<tr>`.
 */
export function HideIfRemoved({ id, children }: { id: string; children: React.ReactNode }) {
  const removed = useRemovedGames();
  return removed.has(id) ? null : children;
}
