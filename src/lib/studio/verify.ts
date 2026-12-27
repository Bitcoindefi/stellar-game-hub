import type { Release } from "@/lib/stellar/studio";
import { parseList, sha256 } from "./pack";
import type { ServedGame } from "./service";

/**
 * Comprobar un juego sin creerle al hub (`pnpm verify:game`): lee la firma del
 * contrato, baja lo que se sirve y compara. Los textos van en inglés porque es
 * la herramienta para quien llega de afuera.
 */
export type GameCheck = {
  outcome:
    | "match"
    /** El autor firmó una versión más nueva, que el hub todavía no publicó. Lo que se sirve lo firmó antes. */
    | "older"
    | "older_unproven"
    | "unsigned"
    | "retired"
    | "tampered";
  files: number;
  bytes: number;
  /** Los archivos que no coinciden con lo firmado. */
  bad: string[];
};

export async function checkGame(
  served: ServedGame,
  release: Release | null,
  read: { file(path: string): Promise<Uint8Array | null>; wasSigned(served: ServedGame): Promise<boolean> },
): Promise<GameCheck> {
  const none = { files: 0, bytes: 0, bad: [] as string[] };
  if (!release || release.author !== served.author) return { outcome: "unsigned", ...none };

  const text = (bytes: Uint8Array | null) => new TextDecoder().decode(bytes ?? new Uint8Array());
  const [list, listing] = [await read.file("_sgh/files.txt"), await read.file("_sgh/listing.json")];
  const bad: string[] = [];
  if (!list || (await sha256(list)) !== served.build) bad.push("_sgh/files.txt");
  if (!listing || (await sha256(listing)) !== served.meta) bad.push("_sgh/listing.json");
  if (bad.length > 0) return { outcome: "tampered", ...none, bad };

  const files = parseList(text(list));
  let bytes = 0;
  for (const file of files) {
    const data = await read.file(file.path);
    bytes += data?.length ?? 0;
    if (!data || (await sha256(data)) !== file.sha256) bad.push(file.path);
  }
  const found = { files: files.length, bytes, bad };
  if (bad.length > 0) return { outcome: "tampered", ...found };
  if (release.retired) return { outcome: "retired", ...found };
  if (release.build === served.build && release.meta === served.meta) return { outcome: "match", ...found };
  return { outcome: (await read.wasSigned(served)) ? "older" : "older_unproven", ...found };
}
