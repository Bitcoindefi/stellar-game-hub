import { FAKE_STUDIO, STUDIO_ADDRESS, type Release } from "@/lib/stellar/studio";
import { StudioError } from "./registry";

/**
 * Lo que está firmado en la red, leído por el servidor. Es la única fuente de
 * quién es el autor: lo que diga el pedido no cuenta.
 */
export async function signedRelease(slug: string): Promise<Release | null> {
  if (process.env.NODE_ENV !== "production" && FAKE_STUDIO) return (await import("./chain-local")).localRelease(slug);
  if (!STUDIO_ADDRESS) throw new StudioError("off");
  const { chainStudio } = await import("@/lib/stellar/studio-chain");
  return chainStudio(STUDIO_ADDRESS)
    .release(slug)
    .catch((e) => {
      throw new StudioError("network", String(e));
    });
}

/** La transacción que dijo el navegador del autor, sólo si de verdad firmó esa versión. */
export async function confirmedTx(hash: string | null, release: Release): Promise<string | null> {
  if (!hash) return null;
  if (process.env.NODE_ENV !== "production" && FAKE_STUDIO) return (await (await import("./chain-local")).localSignedIn(hash, release.build, release.meta)) ? hash : null;
  if (!STUDIO_ADDRESS) return null;
  const { wasSignedIn } = await import("@/lib/stellar/studio-chain");
  return (await wasSignedIn(hash, STUDIO_ADDRESS, release).catch(() => false)) ? hash : null;
}
