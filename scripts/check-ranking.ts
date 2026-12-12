/**
 * Prueba el ranking en producción de punta a punta: anota un puntaje con la
 * fila de monitoreo (que nunca se muestra) y lo vuelve a leer.
 *
 *   pnpm check:ranking            contra https://stellargame.vercel.app
 *   SITE=http://localhost:3000 pnpm check:ranking
 */
import { PROBE_ADDRESS } from "../src/lib/rankings/model";
import { rankedGames } from "../src/lib/rankings/scope";
import { SITE_URL } from "../src/lib/site";

const SITE = (process.env.SITE ?? SITE_URL).replace(/\/$/, "");

async function main() {
  const game = rankedGames[0];
  if (!game) {
    console.log("Ningún juego reporta puntajes todavía: nada que probar.");
    return;
  }
  type Board = { configured?: boolean; entries?: { player: string; score: number }[] };
  const read = async () => {
    const res = await fetch(`${SITE}/api/rankings?juego=${game.id}&sonda=1`);
    const data = (await res.json()) as Board;
    return { status: res.status, data, row: data.entries?.find((e) => e.player === PROBE_ADDRESS) };
  };

  // Un punto más que la vez anterior: así cada corrida escribe de verdad sin
  // salirse nunca del tope del juego.
  const before = await read();
  const score = (before.row?.score ?? 0) + 1;

  const post = await fetch(`${SITE}/api/rankings`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: SITE },
    body: JSON.stringify({ gameId: game.id, score, address: PROBE_ADDRESS, name: "sonda" }),
  });
  console.log(`POST ${post.status} ${await post.text()}`);
  if (!post.ok) throw new Error("El ranking no aceptó el puntaje de prueba.");

  const { status, data, row } = await read();
  console.log(`GET  ${status} configurado=${data.configured} filas=${data.entries?.length ?? 0} sonda=${row?.score ?? "no está"}`);
  if (row?.score !== score) throw new Error("El puntaje de prueba no quedó guardado.");

  const hidden = (await (await fetch(`${SITE}/api/rankings?juego=${game.id}&t=${score}`)).json()) as { entries?: { player: string }[] };
  if (hidden.entries?.some((e) => e.player === PROBE_ADDRESS)) throw new Error("La fila de monitoreo se ve en el ranking público.");
  if (!data.configured) console.log("Aviso: el almacenamiento no está configurado; los puntajes viven en memoria.");
  console.log("Ranking ok.");
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
