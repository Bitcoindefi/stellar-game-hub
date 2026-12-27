import { isSlug } from "./listing-slug";

/** Lo que entiende scripts/studio.ts, separado para poder probarlo. */
export type StudioCommand =
  | { kind: "list" }
  | { kind: "show"; slug: string }
  | { kind: "check"; slug: string }
  | { kind: "approve"; slug: string; build: string }
  | { kind: "reject"; slug: string; build: string; reason: string }
  | { kind: "switch"; name: "uploads" | "games"; on: boolean }
  | { kind: "clean" };

export const STUDIO_USAGE = [
  "Uso (con TAKEDOWN_BLOB_TOKEN=..., o con --local para el estudio simulado de esta máquina):",
  "  pnpm studio list                             qué espera revisión, qué está publicado y las denuncias",
  "  pnpm studio show <nombre>                    la ficha, lo que vio el chequeo y el enlace para jugarlo",
  "  pnpm studio check <nombre>                   lo abre 20 segundos en un navegador y cuenta qué pasó",
  "  pnpm studio approve <nombre> <huella>        lo publica (la huella del build que probaste, 12 caracteres o más)",
  '  pnpm studio reject <nombre> <huella> "motivo"  no lo publica; el autor lee el motivo',
  "  pnpm studio open | close                     recibir juegos, o dejar de recibirlos",
  "  pnpm studio on | off                         mostrar los publicados, o apagarlos todos",
  "  pnpm studio clean                            borra los paquetes que nunca terminaron de llegar",
  "",
  'Dar de baja uno publicado: pnpm takedown add c-<nombre> "motivo"',
].join("\n");

export type ParsedStudio = { ok: true; command: StudioCommand; local: boolean } | { ok: false; error: string };

export function parseStudioArgs(argv: readonly string[]): ParsedStudio {
  const local = argv.includes("--local");
  const [cmd, slug, build, ...rest] = argv.filter((a) => a !== "--local");
  const ok = (command: StudioCommand): ParsedStudio => ({ ok: true, command, local });
  switch (cmd) {
    case "list":
    case "clean":
      return ok({ kind: cmd });
    case "open":
    case "close":
      return ok({ kind: "switch", name: "uploads", on: cmd === "open" });
    case "on":
    case "off":
      return ok({ kind: "switch", name: "games", on: cmd === "on" });
    case "show":
    case "check":
    case "approve":
    case "reject": {
      // Se acepta también el id con prefijo, que es el que se ve en la dirección.
      const name = slug?.startsWith("c-") && isSlug(slug.slice(2)) ? slug.slice(2) : slug;
      if (!isSlug(name)) return { ok: false, error: slug ? `nombre inválido: ${slug}` : "falta el nombre del juego" };
      if (cmd === "show" || cmd === "check") return ok({ kind: cmd, slug: name });
      if (!build || !/^[0-9a-f]{12,64}$/.test(build)) return { ok: false, error: "falta la huella del build que probaste (12 caracteres o más, la muestra `pnpm studio show`)" };
      if (cmd === "approve") return ok({ kind: "approve", slug: name, build });
      const reason = rest.join(" ").trim();
      return reason ? ok({ kind: "reject", slug: name, build, reason }) : { ok: false, error: "un rechazo lleva motivo: es lo que lee el autor" };
    }
    default:
      return { ok: false, error: cmd ? `comando desconocido: ${cmd}` : "falta el comando" };
  }
}
