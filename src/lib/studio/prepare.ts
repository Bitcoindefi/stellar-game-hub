import { checkFiles, PackError, type SourceFile } from "./pack";
import { extensionOf, isJunk } from "./paths";

/**
 * De lo que soltó el autor a los archivos que se firman. Hace tres cosas, y las
 * tres se le muestran:
 *
 *  1. Saca lo que no es del juego (.DS_Store, node_modules, .map).
 *  2. Busca la carpeta donde está index.html, y la usa de raíz.
 *  3. Le suma una línea a cada HTML: el script del hub que le da al juego dónde
 *     guardar. Se la suma acá, antes de firmar, y no el servidor después: así lo
 *     que se sirve es, byte a byte, lo que el autor firmó.
 */
export const SHIM_TAG = '<script src="/sdk/hosted-shim.js"></script>';

export type Prepared = {
  files: SourceFile[];
  bytes: number;
  /** Cuántos archivos se sacaron, y a cuántos HTML se les sumó la línea. */
  ignored: number;
  patched: number;
  /** La carpeta que se tomó como raíz, o "" si era la de arriba. */
  root: string;
};

const encoder = new TextEncoder();
/** Un byte por carácter: buscar en el HTML sin tocar su codificación. */
const latin1 = new TextDecoder("latin1");

/** El HTML con la línea del hub primera adentro del <head>. Los demás bytes no cambian. */
export function withShim(html: Uint8Array): Uint8Array {
  const text = latin1.decode(html);
  if (text.includes("/sdk/hosted-shim.js")) return html;
  // Un HTML en UTF-16 no se puede tocar así.
  if ((html[0] === 0xff && html[1] === 0xfe) || (html[0] === 0xfe && html[1] === 0xff)) throw new PackError("malformed", "UTF-16");
  const visible = text.replace(/<!--[\s\S]*?-->/g, (comment) => " ".repeat(comment.length));
  const place = /<head(?:\s[^>]*)?>/i.exec(visible) ?? /<html(?:\s[^>]*)?>/i.exec(visible) ?? /<!doctype[^>]*>/i.exec(visible);
  const at = place ? place.index + place[0].length : html[0] === 0xef && html[1] === 0xbb && html[2] === 0xbf ? 3 : 0;
  const tag = encoder.encode(SHIM_TAG);
  const out = new Uint8Array(html.length + tag.length);
  out.set(html.subarray(0, at));
  out.set(tag, at);
  out.set(html.subarray(at), at + tag.length);
  return out;
}

export function prepareBuild(entries: readonly SourceFile[]): Prepared {
  const useful = entries.filter((e) => !isJunk(e.path));
  if (useful.length === 0) throw new PackError("no_index");

  // Un solo HTML suelto es el juego, se llame como se llame.
  const pages = useful.filter((e) => ["html", "htm"].includes(extensionOf(e.path)));
  if (useful.length === 1 && pages.length === 1) {
    const bytes = withShim(pages[0].bytes);
    checkFiles([{ path: "index.html", size: bytes.length }]);
    return { files: [{ path: "index.html", bytes }], bytes: bytes.length, ignored: entries.length - 1, patched: bytes === pages[0].bytes ? 0 : 1, root: "" };
  }

  const indexes = useful.filter((e) => /(^|\/)index\.html$/i.test(e.path)).sort((a, b) => a.path.split("/").length - b.path.split("/").length);
  if (indexes.length === 0) throw new PackError("no_index");
  const depth = indexes[0].path.split("/").length;
  // Dos carpetas con su index.html al mismo nivel: no se adivina cuál es el juego.
  if (indexes.filter((e) => e.path.split("/").length === depth).length > 1) throw new PackError("no_index", indexes.map((e) => e.path).slice(0, 3).join(", "));
  const root = indexes[0].path.slice(0, -"index.html".length);

  let patched = 0;
  const files = useful
    .filter((e) => e.path.startsWith(root))
    .map((e) => {
      const path = e.path === indexes[0].path ? "index.html" : e.path.slice(root.length);
      if (!["html", "htm"].includes(extensionOf(path))) return { path, bytes: e.bytes };
      const bytes = withShim(e.bytes);
      if (bytes !== e.bytes) patched++;
      return { path, bytes };
    });
  checkFiles(files.map((f) => ({ path: f.path, size: f.bytes.length })));
  return { files, bytes: files.reduce((n, f) => n + f.bytes.length, 0), ignored: entries.length - files.length, patched, root: root.replace(/\/$/, "") };
}
