import { FAKE_STUDIO } from "@/lib/stellar/studio";
import { approve, reject, StudioError, type StudioErrorCode } from "@/lib/studio/registry";
import { PACK_BYTES } from "@/lib/studio/limits";
import { studioStore, updateRegistry } from "@/lib/studio/store";

/**
 * El estudio simulado: el contrato de mentira y el lugar donde caen los
 * paquetes cuando no hay Blob. Sólo existe en desarrollo: en un build de
 * producción la condición es `false` al compilar, el resto no se incluye y esta
 * ruta contesta 404. Lo comprueba scripts/check-fake-arcade.ts.
 */
const gone = () => new Response("404 Not Found\n", { status: 404, headers: { "Cache-Control": "no-store" } });
const refuse = (error: StudioErrorCode) => Response.json({ error }, { status: 409 });

export async function POST(request: Request) {
  if (process.env.NODE_ENV !== "production" && FAKE_STUDIO) {
    const chain = await import("@/lib/studio/chain-local");
    const body = (await request.json()) as Record<string, string>;
    try {
      switch (body.op) {
        case "release":
          return Response.json({ release: await chain.localRelease(body.slug) });
        case "releases_of":
          return Response.json({ releases: await chain.localReleasesOf(body.author) });
        case "publish":
          return Response.json(await chain.localPublish(body.author, body.slug, body.build, body.meta));
        case "retire":
          return Response.json(await chain.localRetire(body.author, body.slug));
        // Lo que en producción hace el dueño del hub con `pnpm studio`.
        case "approve":
        case "reject": {
          const store = (await studioStore())!;
          await updateRegistry(store, (r) => (body.op === "approve" ? approve(r, body.slug, body.build, new Date()) : reject(r, body.slug, body.build, body.reason, new Date())));
          return Response.json({ ok: true });
        }
      }
    } catch (e) {
      if (e instanceof StudioError) return refuse(e.code);
      throw e;
    }
  }
  return gone();
}

export async function PUT(request: Request) {
  if (process.env.NODE_ENV !== "production" && FAKE_STUDIO) {
    const { receiveLocal } = await import("@/lib/studio/store-local");
    const data = new Uint8Array(await request.arrayBuffer());
    if (data.length > PACK_BYTES) return refuse("too_big");
    try {
      await receiveLocal(new URL(request.url).searchParams.get("pack") ?? "", data);
      return Response.json({ ok: true });
    } catch (e) {
      if (e instanceof StudioError) return refuse(e.code);
      throw e;
    }
  }
  return gone();
}
