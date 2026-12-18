"use client";

import { useMemo, useSyncExternalStore } from "react";
import { parseRemovedResponse } from "./model";

/**
 * Las bajas, del lado del navegador. Las filas de la tienda, el catálogo y la
 * búsqueda vienen en el bundle (o prerenderizadas), así que una baja nueva no
 * las cambia hasta el próximo deploy. Para no esperar, el navegador pide
 * /api/takedowns una vez por carga y esconde los juegos dados de baja.
 *
 * Mientras no llega la respuesta (o si falla), no se esconde nada: la ficha y
 * el launcher de un juego dado de baja ya responden 410 desde el proxy.
 */

const EMPTY: ReadonlySet<string> = new Set();
let removed: ReadonlySet<string> = EMPTY;
let started = false;
const listeners = new Set<() => void>();

function load() {
  if (started) return;
  started = true;
  fetch("/api/takedowns")
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      const ids = parseRemovedResponse(data);
      if (ids.size === 0) return;
      removed = ids;
      for (const listener of listeners) listener();
    })
    .catch(() => {
      // Sin red o sin API: no se esconde nada.
    });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  load();
  return () => {
    listeners.delete(listener);
  };
}

/** Los ids dados de baja. En el servidor y antes de la respuesta, ninguno. */
export function useRemovedGames(): ReadonlySet<string> {
  return useSyncExternalStore(
    subscribe,
    () => removed,
    () => EMPTY,
  );
}

/** La lista sin los juegos dados de baja. Devuelve la misma lista si no hay bajas. */
export function useVisibleGames<T extends { id: string }>(list: T[]): T[] {
  const gone = useRemovedGames();
  return useMemo(() => (gone.size === 0 ? list : list.filter((g) => !gone.has(g.id))), [list, gone]);
}
