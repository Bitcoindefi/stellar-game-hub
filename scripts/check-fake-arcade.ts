/**
 * Comprueba, sobre el build de producción ya hecho, que el arcade falso
 * (src/lib/stellar/arcade-fake.ts) y el estudio simulado (studio-fake.ts y
 * lib/studio/store-local.ts) no quedaron adentro: ni en lo que baja el navegador
 * ni en el servidor. Corre al final de `pnpm check`.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { FAKE_MARK } from "../src/lib/stellar/arcade-fake";
import { FAKE_STUDIO_MARK } from "../src/lib/stellar/studio-fake";
import { LOCAL_STORE_MARK } from "../src/lib/studio/store-local";

const BUILD = path.join(import.meta.dirname, "..", ".next");
const files = ["static", "server"]
  .map((dir) => path.join(BUILD, dir))
  .filter((dir) => existsSync(dir))
  .flatMap((dir) => readdirSync(dir, { recursive: true, withFileTypes: true }))
  .filter((entry) => entry.isFile() && /\.(js|mjs|html|rsc)$/.test(entry.name))
  .map((entry) => path.join(entry.parentPath, entry.name));

if (files.length === 0) {
  console.error("No hay un build que revisar: corré `pnpm build` antes.");
  process.exit(1);
}
const marks = [FAKE_MARK, FAKE_STUDIO_MARK, LOCAL_STORE_MARK];
const guilty = files.filter((file) => {
  const text = readFileSync(file, "utf8");
  return marks.some((mark) => text.includes(mark));
});
if (guilty.length > 0) {
  console.error(`El arcade falso o el estudio simulado quedaron en el build de producción:\n${guilty.map((f) => `  ${path.relative(BUILD, f)}`).join("\n")}`);
  process.exit(1);
}
console.log(`Ni el arcade falso ni el estudio simulado están en el build de producción (${files.length} archivos revisados).`);
