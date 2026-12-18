/**
 * El puesto de cada juego en una lista con orden (un podio, un ranking): su
 * posición en la lista completa, contando desde 1. Se calcula antes de
 * esconder los juegos dados de baja, así una baja no le cambia el puesto a
 * los que estaban debajo.
 */
export function rankMap(list: readonly { id: string }[]): Map<string, number> {
  const out = new Map<string, number>();
  list.forEach((g, i) => {
    if (!out.has(g.id)) out.set(g.id, i + 1);
  });
  return out;
}
