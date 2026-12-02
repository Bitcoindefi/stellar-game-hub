/**
 * Error con un código en vez de un texto: el mensaje que ve el jugador sale del
 * diccionario de su idioma (`auth.errors[code]`).
 */
export class HubError extends Error {
  constructor(public readonly code: string) {
    super(code);
    this.name = "HubError";
  }
}
