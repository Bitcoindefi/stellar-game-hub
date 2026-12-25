import { HUB_REPO } from "./credits";

/**
 * El commit del repo del hub que agregó `ports/<id>/`. El segundo link a los
 * scripts del build va fijo a ese commit, no a una rama que se mueve.
 *
 * Ojo al mergear: si feature/hub-general se rebasea o se squashea, este
 * commit puede no quedar en GitHub. Entonces hay que cambiarlo por el commit
 * que agregó ports/ en main (ver ports/README.md). El primer link no depende
 * de esto: es la copia que sirve el hub junto al build.
 */
export const PORTS_COMMIT = "f2c0f8d76e857b2d0885c45a1ea35f5b25dd326f";

/** La carpeta `ports/<id>/` del repo del hub, en `PORTS_COMMIT`. */
export const portScriptsUrl = (id: string) => `${HUB_REPO}/tree/${PORTS_COMMIT}/ports/${id}`;

/**
 * La copia de `ports/<id>/` que sirve el hub junto al build (un test revisa
 * que sea igual): el primer link de "Cómo lo armamos". Hex-a-hop y Passage la
 * llevan en port/; Pingus en source/, con una página que lista los archivos.
 */
export const portServedScripts: Record<string, string> = {
  "hex-a-hop": "/games/hex-a-hop/port/UPSTREAM.txt",
  passage: "/games/passage/port/UPSTREAM.txt",
  pingus: "/games/pingus/source/index.html",
};
