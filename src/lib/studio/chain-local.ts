import type { Release } from "@/lib/stellar/studio";
import { StudioError } from "./registry";
import { LOCAL_STORE_MARK, readLocal, saveLocal } from "./store-local";

/**
 * El contrato `studio` de mentira: las mismas reglas que docs/studio.md, en un
 * archivo de esta máquina. No hay firma ni transacción. Existe sólo con el
 * estudio simulado; lo alcanza el navegador por /api/studio/simulated.
 */
type Chain = { mark: string; ledger: number; releases: Release[]; transactions: Record<string, Release> };

async function load(): Promise<Chain> {
  const data = await readLocal("chain.json");
  return data ? (JSON.parse(data.toString("utf8")) as Chain) : { mark: LOCAL_STORE_MARK, ledger: 1000, releases: [], transactions: {} };
}

export const localRelease = async (slug: string) => (await load()).releases.find((r) => r.slug === slug) ?? null;
export const localReleasesOf = async (author: string) => (await load()).releases.filter((r) => r.author === author);
export const localSignedIn = async (hash: string, build: string, meta: string) => {
  const release = (await load()).transactions[hash];
  return release?.build === build && release.meta === meta;
};

export async function localPublish(author: string, slug: string, build: string, meta: string): Promise<{ hash: string }> {
  const chain = await load();
  const last = chain.releases.find((r) => r.slug === slug);
  if (last && last.author !== author) throw new StudioError("name_taken");
  const release: Release = { slug, author, build, meta, version: (last?.version ?? 0) + 1, ledger: chain.ledger + 1, retired: false };
  const hash = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, "0")).join("");
  await saveLocal(
    "chain.json",
    JSON.stringify({ ...chain, ledger: release.ledger, releases: [...chain.releases.filter((r) => r.slug !== slug), release], transactions: { ...chain.transactions, [hash]: release } }, null, 2),
  );
  return { hash };
}

export async function localRetire(author: string, slug: string): Promise<{ hash: string }> {
  const chain = await load();
  const last = chain.releases.find((r) => r.slug === slug);
  if (!last) throw new StudioError("not_found");
  if (last.author !== author) throw new StudioError("name_taken");
  if (last.retired) throw new StudioError("retired");
  await saveLocal("chain.json", JSON.stringify({ ...chain, releases: chain.releases.map((r) => (r === last ? { ...r, retired: true } : r)) }, null, 2));
  return { hash: "0".repeat(64) };
}
