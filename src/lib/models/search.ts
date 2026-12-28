import { cacheLife } from "next/cache";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { toResults, upstreamUrl, type ModelResults, type ModelSearch } from "./polyfork";

/**
 * El pedido a Polyfork. Lo usan la API del buscador (src/app/api/models) y el
 * servidor MCP (src/lib/agents), siempre desde el servidor, para cumplir sus
 * condiciones: un User-Agent con el nombre del producto y esperar ante un 429.
 */

const USER_AGENT = `${SITE_NAME.replace(/\s+/g, "")}/1.0 (+${SITE_URL}/modelos)`;

/** `busy`: Polyfork pide esperar `retryAfter` segundos. */
export type ModelsFailure = { error: "unreachable" | "upstream" } | { error: "busy"; retryAfter: string };

export async function searchModels(search: ModelSearch): Promise<ModelResults | ModelsFailure> {
  let res: Response;
  try {
    res = await fetch(upstreamUrl(search), {
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
  } catch {
    return { error: "unreachable" };
  }
  if (res.status === 429) {
    const after = res.headers.get("retry-after") ?? "";
    return { error: "busy", retryAfter: /^\d{1,4}$/.test(after) ? after : "60" };
  }
  if (!res.ok) return { error: "upstream" };
  try {
    return toResults(await res.json(), search);
  } catch {
    return { error: "upstream" };
  }
}

/** Lo mismo, guardado un rato: al MCP le llega por POST, que la CDN no guarda. */
export async function cachedModels(search: ModelSearch): Promise<ModelResults | ModelsFailure> {
  "use cache";
  const found = await searchModels(search);
  cacheLife("error" in found ? { stale: 30, revalidate: 30, expire: 300 } : { stale: 300, revalidate: 600, expire: 3600 });
  return found;
}
