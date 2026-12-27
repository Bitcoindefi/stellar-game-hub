/**
 * Un freno para mensajes que llegan de un iframe: deja pasar `burst` seguidos y
 * después uno cada `everyMs`. Una partida lleva minutos, así que un jugador
 * nunca lo nota; un juego que manda partidas sin parar, sí. `cost`: lo que
 * gasta este pedido, si no todos cuestan lo mismo.
 */
export function rateLimit(burst: number, everyMs: number, now: () => number = Date.now): (cost?: number) => boolean {
  let left = burst;
  let since = now();
  return (cost = 1) => {
    const refill = Math.floor((now() - since) / everyMs);
    if (refill > 0) {
      left = Math.min(burst, left + refill);
      since += refill * everyMs;
    }
    if (left < cost) return false;
    left -= cost;
    return true;
  };
}
