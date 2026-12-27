/**
 * El montaje de un tráiler: de los cuadros grabados a webm, mp4 y póster.
 *
 * Todo pasa por ffmpeg, con la carpeta de trabajo como directorio actual y
 * nombres relativos: así anda igual con un ffmpeg de Linux que con el de
 * Windows llamado desde WSL.
 */
import { spawn } from "node:child_process";
import { readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";

export const FPS = 30;
export const WIDTH = 1280;
export const HEIGHT = 720;
/** Lo que puede pesar cada archivo. */
export const MAX_BYTES = 1_500_000;
/** Lo que puede pesar cada archivo de la versión con sonido. */
export const MAX_SOUND_BYTES = 6_000_000;
/** Lo que tarda la placa del final en tapar el último plano. */
const WIPE = 0.4;

type Shot = {
  name: string;
  seconds: number;
  /** Recorte en fracciones del cuadro: [x, y, ancho]. El alto sale solo, a 16:9. */
  crop?: [number, number, number];
  /** Qué punta de la toma se usa ("start" si no dice), y cuántos segundos se saltean desde ahí. */
  take?: "start" | "end";
  from?: number;
};

/** Lo que el montaje usa de los planos de un juego (scripts/trailers/<id>.mjs). */
export type Plan = {
  shots: Shot[];
  /** Segundos de la placa del final. */
  close?: { seconds?: number };
};

type Cut = Pick<Shot, "seconds" | "take" | "from">;

/** El primer cuadro de la toma que entra en el plano. */
function firstFrame(count: number, { seconds, take = "start", from = 0 }: Cut): number {
  const skip = Math.round(from * FPS);
  return take === "end" ? Math.max(0, count - Math.round(seconds * FPS) - skip) : skip;
}

/** Los cuadros de una toma de `count` que entran en el plano. Si la toma quedó corta, el último se repite. */
export function pickFrames(count: number, cut: Cut): number[] {
  if (count === 0) throw new Error("La toma no tiene cuadros.");
  const wanted = Math.round(cut.seconds * FPS);
  const start = firstFrame(count, cut);
  return Array.from({ length: wanted }, (_, i) => Math.min(start + i, count - 1));
}

function ffmpeg(bin: string, cwd: string, args: string[], input?: AsyncIterable<Buffer>): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, ["-hide_banner", "-loglevel", "error", "-y", ...args], { cwd, stdio: [input ? "pipe" : "ignore", "inherit", "inherit"] });
    child.on("error", reject);
    child.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg terminó con ${code}: ${args.join(" ")}`))));
    if (input) {
      void (async () => {
        for await (const chunk of input) if (!child.stdin!.write(chunk)) await new Promise((r) => child.stdin!.once("drain", r));
        child.stdin!.end();
      })().catch(reject);
    }
  });
}

/** Chrome entrega JPEG de rango completo; el video va en bt709 de rango limitado. */
const TO_VIDEO = `scale=${WIDTH}:${HEIGHT}:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p,setsar=1`;
const TAGS = ["-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv"];

/** Pega los planos y la placa en una copia casi sin pérdida. Devuelve cuánto dura. */
export async function assemble(bin: string, dir: string, { shots, close: { seconds: close = 1.8 } = {} }: Plan): Promise<number> {
  for (const shot of shots) {
    const { count } = JSON.parse(await readFile(path.join(dir, `${shot.name}.json`), "utf8")) as { count: number };
    async function* bytes() {
      for (const i of pickFrames(count, shot)) yield await readFile(path.join(dir, shot.name, `${String(i).padStart(5, "0")}.jpg`));
    }
    const crop = shot.crop ? `crop=iw*${shot.crop[2]}:ih*${shot.crop[2]}:iw*${shot.crop[0]}:ih*${shot.crop[1]},` : "";
    await ffmpeg(bin, dir, ["-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-", "-vf", crop + TO_VIDEO, "-c:v", "libx264", "-preset", "veryfast", "-crf", "8", ...TAGS, `${shot.name}.mkv`], bytes());
  }
  const played = shots.reduce((sum, shot) => sum + Math.round(shot.seconds * FPS) / FPS, 0);
  const wipeAt = played - WIPE;
  const seconds = close > 0 ? wipeAt + close : played;
  const clips = shots.flatMap((shot) => ["-i", `${shot.name}.mkv`]);
  const joined = `${shots.map((_, i) => `[${i}:v]`).join("")}concat=n=${shots.length}:v=1:a=0`;
  // La placa entra desde la derecha y frena: el último plano sigue vivo mientras lo tapa.
  const x = `W*pow(1-clip((t-${wipeAt.toFixed(3)})/${WIPE}\\,0\\,1)\\,3)`;
  const graph =
    close > 0
      ? `${joined},tpad=stop_mode=clone:stop_duration=${close}[v];[${shots.length}:v]${TO_VIDEO.replace("format=yuv420p", "format=yuva420p")}[p];[v][p]overlay=x='${x}':y=0:eof_action=repeat,format=yuv420p[out]`
      : `${joined}[out]`;
  const plate = close > 0 ? ["-loop", "1", "-framerate", String(FPS), "-i", "plate.png"] : [];
  await ffmpeg(bin, dir, [...clips, ...plate, "-filter_complex", graph, "-map", "[out]", "-t", seconds.toFixed(3), "-r", String(FPS), "-c:v", "libx264", "-preset", "veryfast", "-crf", "8", ...TAGS, "master.mkv"]);
  // Para mirarlo de un vistazo: un cuadro cada medio segundo.
  const rows = Math.ceil((seconds * 2) / 6);
  await ffmpeg(bin, dir, ["-i", "master.mkv", "-vf", `fps=2,scale=426:-2,tile=6x${rows}:padding=4`, "-frames:v", "1", "-q:v", "4", "sheet.jpg"]);
  return seconds;
}

/** Lo que tarda en apagarse el sonido de un plano debajo del que sigue, y en irse el del último. */
const FADE = 0.35;
const LAST_FADE = 1.2;
/** Un sonido arranca en algún punto del cuadro anterior al que lo muestra: con esto quedan juntos. */
const LAG = 0.02;

/**
 * El sonido de cada plano, en su lugar: `master.wav` dura lo mismo que `master.mkv`.
 * Cada uno entra justo con su primer cuadro y se apaga mientras arranca el que sigue.
 */
export async function assembleSound(bin: string, dir: string, { shots }: Plan, seconds: number): Promise<void> {
  let at = 0;
  const chains: string[] = [];
  for (const [i, shot] of shots.entries()) {
    const { count } = JSON.parse(await readFile(path.join(dir, `${shot.name}.json`), "utf8")) as { count: number };
    const start = firstFrame(count, shot) / FPS;
    const length = Math.round(shot.seconds * FPS) / FPS;
    const fade = i === shots.length - 1 ? LAST_FADE : FADE;
    chains.push(
      `[${i}:a]atrim=start=${start.toFixed(4)}:end=${(start + length + fade).toFixed(4)},asetpts=PTS-STARTPTS,afade=t=in:d=${i ? 0.06 : 0.02},afade=t=out:st=${length.toFixed(4)}:d=${fade},adelay=${Math.round((at + LAG) * 1000)}:all=1[s${i}]`,
    );
    at += length;
  }
  const mixed = `${shots.map((_, i) => `[s${i}]`).join("")}amix=inputs=${shots.length}:duration=longest:normalize=0`;
  await ffmpeg(bin, dir, [
    ...shots.flatMap((shot) => ["-i", `${shot.name}.wav`]),
    "-filter_complex", `${chains.join(";")};${mixed},loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000,apad[out]`,
    "-map", "[out]", "-t", seconds.toFixed(3), "-c:a", "pcm_s16le", "master.wav",
  ]);
}

/** Calidad pareja con un tope de peso: si igual se pasa, se vuelve a codificar más apretado. */
async function underLimit(dir: string, file: string, seconds: number, encode: (kbps: number) => Promise<void>, limit = MAX_BYTES): Promise<void> {
  for (let kbps = (limit * 8 * 0.94) / seconds / 1000; ; kbps *= 0.88) {
    await encode(Math.floor(kbps));
    const { size } = await stat(path.join(dir, file));
    if (size <= limit) return;
  }
}

/** Las dos versiones y el póster, que es el primer cuadro. */
export async function encode(bin: string, dir: string, seconds: number): Promise<void> {
  await underLimit(dir, "trailer.webm", seconds, async (kbps) => {
    const vp9 = ["-i", "master.mkv", "-an", "-c:v", "libvpx-vp9", "-crf", "30", "-b:v", `${kbps}k`, "-g", "240", "-row-mt", "1", "-tile-columns", "1", "-deadline", "good", "-passlogfile", "vp9", ...TAGS];
    await ffmpeg(bin, dir, [...vp9, "-cpu-used", "4", "-pass", "1", "-f", "null", "-"]);
    await ffmpeg(bin, dir, [...vp9, "-cpu-used", "1", "-pass", "2", "trailer.webm"]);
  });
  await underLimit(dir, "trailer.mp4", seconds, (kbps) =>
    ffmpeg(bin, dir, ["-i", "master.mkv", "-an", "-c:v", "libx264", "-preset", "slower", "-profile:v", "high", "-crf", "22", "-maxrate", `${kbps}k`, "-bufsize", `${kbps * 2}k`, "-g", "240", "-movflags", "+faststart", ...TAGS, "trailer.mp4"]),
  );
  await ffmpeg(bin, dir, ["-i", "master.mkv", "-frames:v", "1", "-q:v", "3", "poster.jpg"]);
}

/** Lo mismo para la versión con sonido: Opus en el webm, AAC en el mp4. */
export async function encodeSound(bin: string, dir: string, seconds: number): Promise<void> {
  const sources = ["-i", "master.mkv", "-i", "master.wav", "-map", "0:v", "-map", "1:a", "-shortest"];
  await underLimit(
    dir,
    "full.webm",
    seconds,
    async (kbps) => {
      const vp9 = ["-c:v", "libvpx-vp9", "-crf", "33", "-b:v", `${kbps - 112}k`, "-g", "240", "-row-mt", "1", "-tile-columns", "1", "-deadline", "good", "-passlogfile", "vp9", ...TAGS];
      await ffmpeg(bin, dir, ["-i", "master.mkv", "-an", ...vp9, "-cpu-used", "4", "-pass", "1", "-f", "null", "-"]);
      await ffmpeg(bin, dir, [...sources, ...vp9, "-cpu-used", "2", "-pass", "2", "-c:a", "libopus", "-b:a", "112k", "full.webm"]);
    },
    MAX_SOUND_BYTES,
  );
  await underLimit(
    dir,
    "full.mp4",
    seconds,
    (kbps) =>
      ffmpeg(bin, dir, [...sources, "-c:v", "libx264", "-preset", "slower", "-profile:v", "high", "-crf", "23", "-maxrate", `${kbps - 128}k`, "-bufsize", `${(kbps - 128) * 2}k`, "-g", "240", ...TAGS, "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", "full.mp4"]),
    MAX_SOUND_BYTES,
  );
  await ffmpeg(bin, dir, ["-i", "master.mkv", "-frames:v", "1", "-q:v", "3", "full.jpg"]);
}

export async function writeJson(file: string, data: unknown): Promise<void> {
  await writeFile(file, JSON.stringify(data, null, 2) + "\n");
}
