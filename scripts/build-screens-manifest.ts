/**
 * Regenera src/lib/games/screens.json a partir de lo que hay en
 * public/screens/<id>/ y, en inglés, en public/screens/en/<id>/. Correlo después de sumar, borrar o reordenar capturas:
 *
 *   pnpm screens:manifest
 *
 * Las anchas (`wide-*.jpg`) van en orden alfabético; `tall.jpg` es la vertical.
 * Las carpetas de juegos que ya no están en el catálogo se avisan y se ignoran.
 */
import { readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { games } from "../src/lib/games/catalog";

const ROOT = path.resolve(import.meta.dirname, "..");
const DIR = path.join(ROOT, "public", "screens");

type Screens = { wide: string[]; tall: string | null };

/** Las capturas de cada juego en una carpeta; `base` es su ruta pública. */
async function collect(dir: string, base: string, known: Set<string>) {
  const out: Record<string, Screens> = {};
  const folders = (await readdir(dir, { withFileTypes: true }).catch(() => [])).filter((d) => d.isDirectory() && d.name !== "en");

  for (const folder of folders.sort((a, b) => a.name.localeCompare(b.name))) {
    if (!known.has(folder.name)) {
      console.warn(`public${base}/${folder.name}: no hay un juego con ese id, se ignora.`);
      continue;
    }
    const files = (await readdir(path.join(dir, folder.name))).sort();
    const url = (f: string) => `${base}/${folder.name}/${f}`;
    const wide = files.filter((f) => /^wide-.*\.(jpe?g|webp|png)$/.test(f)).map(url);
    const tall = files.find((f) => /^tall\.(jpe?g|webp|png)$/.test(f));
    if (wide.length || tall) out[folder.name] = { wide, tall: tall ? url(tall) : null };
  }
  return out;
}

async function main() {
  const known = new Set(games.map((g) => g.id));
  const out: Record<string, Screens & { en?: Screens }> = await collect(DIR, "/screens", known);
  for (const [id, en] of Object.entries(await collect(path.join(DIR, "en"), "/screens/en", known))) {
    if (out[id]) out[id].en = en;
  }

  await writeFile(path.join(ROOT, "src", "lib", "games", "screens.json"), JSON.stringify(out, null, 2) + "\n");
  const missing = games.filter((g) => !out[g.id]).map((g) => g.id);
  console.log(`${Object.keys(out).length}/${games.length} juegos con capturas.`);
  if (missing.length) console.log(`Sin capturas: ${missing.join(", ")}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
