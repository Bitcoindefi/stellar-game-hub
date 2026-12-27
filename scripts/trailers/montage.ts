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
/** Lo que tarda la placa del final en tapar el último plano. */
const WIPE = 0.4;

type Shot = {
  name: string;
  seconds: number;
  /** Recorte en fracciones del cuadro: [x, y, ancho]. El alto sale solo, a 16:9. */
  crop: [number, number, number] | null;
  /** Qué punta de la toma se usa, y cuántos segundos se saltean desde ahí. */
  take: "start" | "end";
  from: number;
};
export type Cut = {
  shots: Shot[];
  /** Segundos de la placa del final; 0 la saca. */
  close: number;
};

/** Los cuadros de una toma de `count` que entran en el plano. Si la toma quedó corta, el último se repite. */
export function pickFrames(count: number, { seconds, take, from }: Pick<Shot, "seconds" | "take" | "from">): number[] {
  if (count === 0) throw new Error("La toma no tiene cuadros.");
  const wanted = Math.round(seconds * FPS);
  const skip = Math.round(from * FPS);
  const start = take === "end" ? Math.max(0, count - wanted - skip) : skip;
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
export async function assemble(bin: string, dir: string, cut: Cut): Promise<number> {
  for (const shot of cut.shots) {
    const { count } = JSON.parse(await readFile(path.join(dir, `${shot.name}.json`), "utf8")) as { count: number };
    async function* bytes() {
      for (const i of pickFrames(count, shot)) yield await readFile(path.join(dir, shot.name, `${String(i).padStart(5, "0")}.jpg`));
    }
    const crop = shot.crop ? `crop=iw*${shot.crop[2]}:ih*${shot.crop[2]}:iw*${shot.crop[0]}:ih*${shot.crop[1]},` : "";
    await ffmpeg(bin, dir, ["-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-", "-vf", crop + TO_VIDEO, "-c:v", "libx264", "-preset", "veryfast", "-crf", "8", ...TAGS, `${shot.name}.mkv`], bytes());
  }
  const played = cut.shots.reduce((sum, shot) => sum + Math.round(shot.seconds * FPS) / FPS, 0);
  const wipeAt = played - WIPE;
  const seconds = cut.close > 0 ? wipeAt + cut.close : played;
  const clips = cut.shots.flatMap((shot) => ["-i", `${shot.name}.mkv`]);
  const joined = `${cut.shots.map((_, i) => `[${i}:v]`).join("")}concat=n=${cut.shots.length}:v=1:a=0`;
  // La placa entra desde la derecha y frena: el último plano sigue vivo mientras lo tapa.
  const x = `W*pow(1-clip((t-${wipeAt.toFixed(3)})/${WIPE}\\,0\\,1)\\,3)`;
  const graph =
    cut.close > 0
      ? `${joined},tpad=stop_mode=clone:stop_duration=${cut.close}[v];[${cut.shots.length}:v]${TO_VIDEO.replace("format=yuv420p", "format=yuva420p")}[p];[v][p]overlay=x='${x}':y=0:eof_action=repeat,format=yuv420p[out]`
      : `${joined}[out]`;
  const plate = cut.close > 0 ? ["-loop", "1", "-framerate", String(FPS), "-i", "plate.png"] : [];
  await ffmpeg(bin, dir, [...clips, ...plate, "-filter_complex", graph, "-map", "[out]", "-t", seconds.toFixed(3), "-r", String(FPS), "-c:v", "libx264", "-preset", "veryfast", "-crf", "8", ...TAGS, "master.mkv"]);
  // Para mirarlo de un vistazo: un cuadro cada medio segundo.
  const rows = Math.ceil((seconds * 2) / 6);
  await ffmpeg(bin, dir, ["-i", "master.mkv", "-vf", `fps=2,scale=426:-2,tile=6x${rows}:padding=4`, "-frames:v", "1", "-q:v", "4", "sheet.jpg"]);
  return seconds;
}

/** Calidad pareja con un tope de peso: si igual se pasa, se vuelve a codificar más apretado. */
async function underLimit(dir: string, file: string, seconds: number, encode: (kbps: number) => Promise<void>): Promise<void> {
  for (let kbps = (MAX_BYTES * 8 * 0.94) / seconds / 1000; ; kbps *= 0.88) {
    await encode(Math.floor(kbps));
    const { size } = await stat(path.join(dir, file));
    if (size <= MAX_BYTES) return;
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

/** Los clips y la placa que hay en la carpeta, para saber si falta grabar algo. */
export async function readCut(dir: string): Promise<Cut> {
  return JSON.parse(await readFile(path.join(dir, "cut.json"), "utf8")) as Cut;
}

export async function writeJson(file: string, data: unknown): Promise<void> {
  await writeFile(file, JSON.stringify(data, null, 2) + "\n");
}
