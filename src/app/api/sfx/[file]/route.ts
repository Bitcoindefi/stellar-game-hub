import { parseSound, renderWav } from "@/lib/gamedev/sfx";

/**
 * Un efecto de sonido en WAV, sintetizado a partir de su código (ver
 * src/lib/gamedev/sfx.ts). El mismo código da siempre el mismo sonido, así que
 * la CDN lo guarda y cada uno se calcula una vez. En los que llevan ruido
 * cambia el ruido, no cómo suena.
 */
export async function GET(_req: Request, ctx: RouteContext<"/api/sfx/[file]">) {
  const { file } = await ctx.params;
  const sound = file.endsWith(".wav") ? parseSound(file.slice(0, -4)) : null;
  if (!sound) return Response.json({ error: "invalid_sound" }, { status: 404, headers: { "Cache-Control": "public, max-age=3600" } });
  return new Response(renderWav(sound), {
    headers: {
      "Content-Type": "audio/wav",
      "Content-Disposition": 'inline; filename="sound.wav"',
      "Cache-Control": "public, max-age=31536000, immutable",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
