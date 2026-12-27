import { createHash } from "node:crypto";
import { mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { EMPTY_REGISTRY, StudioError, parseRegistry } from "./registry";
import type { StudioStore } from "./store";

/**
 * El store de desarrollo: una carpeta de esta máquina, `.studio-local/`, que git
 * ignora. Es la misma para `pnpm dev` y para `pnpm studio --local`, así se puede
 * recorrer todo, también la revisión, sin cuentas ni servicios.
 *
 * Existe sólo con el estudio simulado (ver src/lib/stellar/studio.ts). El texto
 * de abajo es la marca que busca scripts/check-fake-arcade.ts en el build de
 * producción.
 */
export const LOCAL_STORE_MARK = "SGH_ESTUDIO_FALSO";

export const localDir = () => process.env.SGH_STUDIO_DIR || path.join(process.cwd(), ".studio-local");
const fileOf = (name: string) => {
  const root = localDir();
  const full = path.join(/* turbopackIgnore: true */ root, name);
  if (!full.startsWith(root + path.sep)) throw new StudioError("bad_request", LOCAL_STORE_MARK);
  return full;
};

const readOrNull = (file: string) => readFile(file).catch(() => null);
const tagOf = (data: Uint8Array) => createHash("sha256").update(data).digest("hex");

export async function saveLocal(name: string, data: Uint8Array | string) {
  const file = fileOf(name);
  await mkdir(path.dirname(file), { recursive: true });
  // Se escribe al lado y se cambia el nombre: nadie lee un archivo a medias.
  const temporary = `${file}.${process.pid}.${Math.random().toString(36).slice(2)}`;
  await writeFile(temporary, data);
  await rename(temporary, file);
}

export const readLocal = (name: string) => readOrNull(fileOf(name));

/** Recibe un paquete. Igual que Blob: no pisa uno que ya está. */
export async function receiveLocal(pack: string, data: Uint8Array) {
  if (!/^studio\/v1\/packs\/[a-z0-9-]+\/\d+-[0-9a-f]{16}-[0-9a-f]{16}\.pack$/.test(pack)) throw new StudioError("bad_request");
  if (await stat(fileOf(pack)).catch(() => null)) throw new StudioError("changed", "already exists");
  await saveLocal(pack, data);
}

const streamOf = (data: Uint8Array) => new Blob([data as Uint8Array<ArrayBuffer>]).stream();

export function localStore(): StudioStore {
  return {
    async read() {
      const data = await readLocal("registry.json");
      // Acá no hay a quién cuidar: el estudio simulado arranca abierto.
      if (!data) return { registry: { ...EMPTY_REGISTRY, uploads: true }, etag: null };
      return { registry: parseRegistry(JSON.parse(data.toString("utf8"))), etag: tagOf(data) };
    },
    async write(registry, etag) {
      const data = await readLocal("registry.json");
      if ((data ? tagOf(data) : null) !== etag) return false;
      await saveLocal("registry.json", `${JSON.stringify(registry, null, 2)}\n`);
      return true;
    },
    async ticket(pack) {
      return { kind: "local", url: `/api/studio/simulated?pack=${encodeURIComponent(pack)}` };
    },
    async range(pack, start, length) {
      const data = await readLocal(pack);
      return data ? streamOf(data.subarray(start, start + length)) : null;
    },
    async whole(pack) {
      const data = await readLocal(pack);
      return data ? new Uint8Array(data) : null;
    },
    async remove(packs) {
      for (const pack of packs) await rm(fileOf(pack), { force: true });
    },
  };
}
