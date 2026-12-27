/**
 * Comprueba, sobre el build de producción ya hecho, que el arcade falso
 * (src/lib/stellar/arcade-fake.ts) no quedó adentro: ni en lo que baja el
 * navegador ni en el servidor. Corre al final de `pnpm check`.
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { FAKE_MARK } from "../src/lib/stellar/arcade-fake";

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
const guilty = files.filter((file) => readFileSync(file, "utf8").includes(FAKE_MARK));
if (guilty.length > 0) {
  console.error(`El arcade falso quedó en el build de producción:\n${guilty.map((f) => `  ${path.relative(BUILD, f)}`).join("\n")}`);
  process.exit(1);
}
console.log(`El arcade falso no está en el build de producción (${files.length} archivos revisados).`);
