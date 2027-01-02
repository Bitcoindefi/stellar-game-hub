import { cacheLife } from "next/cache";

/**
 * La hora con la que el servidor arma la lista. Se guarda un rato, así la página
 * sigue siendo estática; el navegador la corrige con la suya (ver useMinute.ts).
 */
export async function jamsClock(): Promise<number> {
  "use cache";
  cacheLife("hours");
  return Date.now();
}
