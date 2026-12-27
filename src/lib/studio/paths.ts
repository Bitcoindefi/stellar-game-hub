/**
 * Qué nombres y qué tipos de archivo puede llevar un build de la comunidad. Lo
 * usan el navegador del autor, para avisar antes de subir, y el servidor, que
 * vuelve a revisar todo.
 */

/** La carpeta que reserva el hub adentro de cada build: el marco, la lista y las imágenes de la ficha. */
export const RESERVED_DIR = "_sgh";

const MAX_PATH = 200;
const MAX_DEPTH = 12;
/** Caracteres que cambian de significado en una URL, en Windows o en la lista de `sha256sum`. */
const FORBIDDEN = /[\\:*?"<>|%#\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/;

/**
 * La ruta de un archivo adentro del build, o null si no sirve. No arregla
 * nada: una ruta con `..`, absoluta o con caracteres raros se rechaza entera,
 * porque una "arreglada" ya no es la que nombra el juego.
 */
export function safePath(raw: string): string | null {
  if (raw.length === 0 || raw.length > MAX_PATH || FORBIDDEN.test(raw) || !raw.isWellFormed()) return null;
  const parts = raw.split("/");
  if (parts.length > MAX_DEPTH) return null;
  for (const part of parts) if (part === "" || part.startsWith(".") || part.trim() !== part || part.endsWith(".")) return null;
  if (parts[0].toLowerCase() === RESERVED_DIR) return null;
  return raw;
}

/** Los tipos permitidos, con el Content-Type con que se sirven. Nunca se adivina por el contenido. */
export const CONTENT_TYPES: Readonly<Record<string, string>> = {
  html: "text/html; charset=utf-8",
  htm: "text/html; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  mjs: "text/javascript; charset=utf-8",
  css: "text/css; charset=utf-8",
  json: "application/json; charset=utf-8",
  webmanifest: "application/manifest+json; charset=utf-8",
  txt: "text/plain; charset=utf-8",
  md: "text/plain; charset=utf-8",
  csv: "text/plain; charset=utf-8",
  xml: "application/xml; charset=utf-8",
  wasm: "application/wasm",

  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  avif: "image/avif",
  svg: "image/svg+xml",
  ico: "image/x-icon",
  bmp: "image/bmp",

  mp3: "audio/mpeg",
  ogg: "audio/ogg",
  oga: "audio/ogg",
  opus: "audio/ogg",
  wav: "audio/wav",
  m4a: "audio/mp4",
  aac: "audio/aac",
  flac: "audio/flac",
  mp4: "video/mp4",
  webm: "video/webm",

  ttf: "font/ttf",
  otf: "font/otf",
  woff: "font/woff",
  woff2: "font/woff2",

  glb: "model/gltf-binary",
  gltf: "model/gltf+json",
  // Datos de motores (Unity, Godot, Emscripten, Tiled, Spine) y de 3D.
  ...Object.fromEntries(
    [
      "data", "pck", "mem", "bin", "dat", "unityweb", "bundle", "pack", "atlas", "skel", "fnt", "tmx", "tsx", "tmj", "tsj", "ldtk", "ldtkl",
      "obj", "mtl", "stl", "ply", "ktx", "ktx2", "basis", "dds", "hdr", "exr", "mid", "midi", "xm", "mod", "it", "s3m",
    ].map((ext) => [ext, "application/octet-stream"]),
  ),
  ...Object.fromEntries(["glsl", "vert", "frag", "vs", "fs", "wgsl", "lua", "ini", "cfg", "yaml", "yml", "srt", "vtt"].map((ext) => [ext, "text/plain; charset=utf-8"])),
};

/** Los pocos archivos sin extensión que tienen sentido en un build. */
const PLAIN_NAMES = new Set(["license", "licence", "copying", "readme", "authors", "credits", "notice", "changelog", "version"]);

export function extensionOf(path: string): string {
  const name = path.slice(path.lastIndexOf("/") + 1);
  const dot = name.lastIndexOf(".");
  return dot < 0 ? "" : name.slice(dot + 1).toLowerCase();
}

/** Con qué Content-Type se sirve, o null si ese tipo de archivo no se acepta. */
export function contentTypeOf(path: string): string | null {
  const ext = extensionOf(path);
  if (ext) return Object.hasOwn(CONTENT_TYPES, ext) ? CONTENT_TYPES[ext] : null;
  return PLAIN_NAMES.has(path.slice(path.lastIndexOf("/") + 1).toLowerCase()) ? "text/plain; charset=utf-8" : null;
}

/** Lo que dejan los sistemas y los editores, que no es del juego: se saca sin preguntar. */
export function isJunk(path: string): boolean {
  const parts = path.split("/");
  const name = parts[parts.length - 1].toLowerCase();
  return (
    parts.some((part) => ["__macosx", ".git", ".svn", ".vscode", ".idea", "node_modules"].includes(part.toLowerCase())) ||
    [".ds_store", "thumbs.db", "desktop.ini", ".gitignore", ".gitattributes", ".gitkeep", ".nojekyll", ".itch.toml", ".htaccess"].includes(name) ||
    name.startsWith("._") ||
    name.endsWith(".map")
  );
}
