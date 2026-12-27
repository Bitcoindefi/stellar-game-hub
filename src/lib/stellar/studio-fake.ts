import { StudioError, type StudioErrorCode } from "@/lib/studio/registry";
import { ArcadeError } from "./arcade";
import type { Release, Studio } from "./studio";

/**
 * El estudio simulado, del lado del navegador: hace lo mismo que el contrato,
 * contra un archivo de esta máquina (lib/studio/chain-local.ts). No hay firma ni
 * transacción, y la interfaz lo dice en todo momento con el cartel de siempre.
 */
export const FAKE_STUDIO_MARK = "SGH_ESTUDIO_FALSO";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function ask<T>(body: Record<string, unknown>): Promise<T> {
  const res = await fetch("/api/studio/simulated", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = (await res.json()) as T & { error?: StudioErrorCode };
  if (!res.ok) throw new StudioError(data.error ?? "network");
  return data;
}

export function fakeStudio(): Studio {
  return {
    id: FAKE_STUDIO_MARK,
    release: async (slug) => (await ask<{ release: Release | null }>({ op: "release", slug })).release,
    releasesOf: async (author) => (await ask<{ releases: Release[] }>({ op: "releases_of", author })).releases,
    async prepare(signer, action) {
      await wait(300);
      const last = (await ask<{ release: Release | null }>({ op: "release", slug: action.slug })).release;
      if (last && last.author !== signer.address) throw new StudioError("name_taken");
      return {
        async send(onSigned) {
          await wait(1200);
          // Igual que con el arcade falso, se puede probar qué pasa si el autor cancela.
          if (window.localStorage.getItem("sgh:arcade-falso") === "cancelled") throw new ArcadeError("cancelled");
          onSigned();
          await wait(1200);
          return ask<{ hash: string }>({ op: action.fn, author: signer.address, ...action });
        },
      };
    },
  };
}
