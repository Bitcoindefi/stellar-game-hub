/**
 * Cómo agranda el launcher al juego.
 *
 * - "fullscreen": la Fullscreen API del navegador sobre el escenario.
 * - "expand": iPhone (y cualquier navegador sin Fullscreen API para un
 *   elemento que no sea <video>) no deja poner el iframe en pantalla
 *   completa. Ahí el launcher ofrece un modo ampliado: el reproductor ocupa
 *   todo el viewport, sin la barra de arriba, respetando las zonas seguras
 *   (notch, isla, barra de inicio), con un botón para volver.
 * - null: todavía no se sabe (en el servidor, antes de hidratar) o no hay
 *   juego que agrandar (aviso Web3 sin aceptar, juego que no se embebe).
 */
export type ScreenButton = "fullscreen" | "expand" | null;

export function screenButton(input: { fullscreenEnabled: boolean | null; playable: boolean }): ScreenButton {
  if (!input.playable || input.fullscreenEnabled === null) return null;
  return input.fullscreenEnabled ? "fullscreen" : "expand";
}
