import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { LIMITS, MB } from "@/lib/studio/limits";
import { mediaOf, parseListing } from "@/lib/studio/listing";
import { encodePack, listText, openPack, PackError, parseList, readIndex, sha256, type SourceFile } from "@/lib/studio/pack";
import { contentTypeOf, isJunk, safePath } from "@/lib/studio/paths";
import { prepareBuild, SHIM_TAG, withShim } from "@/lib/studio/prepare";
import { unzip } from "@/lib/studio/zip";
import { GAME, game, listOf, text } from "./studio-fixtures";

const open = (bytes: Uint8Array) => openPack(bytes, (meta) => mediaOf(parseListing(meta)));
const codeOf = async (work: () => unknown) => {
  try {
    await work();
  } catch (e) {
    return e instanceof PackError ? e.code : String(e);
  }
  return "sin error";
};
const decode = (bytes: Uint8Array) => new TextDecoder().decode(bytes);

describe("los nombres de archivo", () => {
  it("acepta los de un build común", () => {
    for (const p of ["index.html", "js/main.js", "assets/música/tema 1.ogg", "Build/juego.data", "a-b_c(1).png"]) expect(safePath(p), p).toBe(p);
  });

  it("rechaza todo lo que pueda salirse de su carpeta o confundir", () => {
    const bad = [
      "", "/etc/passwd", "../index.html", "a/../../b.js", "a//b.js", "./index.html", "a/./b.js", "a\\..\\b.js", "C:/x.js", "a/b/", ".env", "js/.git/config",
      "%2e%2e/x.js", "a%2Fb.js", "x.js?y", "x.js#y", "a\nb.js", "a\u0000.js", "\u202egnp.exe", "nota .", " a.js", "_sgh/frame.html", "_SGH/files.txt", "x".repeat(201),
      Array(14).fill("a").join("/"), "\ud800.png",
    ];
    for (const p of bad) expect(safePath(p), JSON.stringify(p)).toBeNull();
  });

  it("sólo sirve tipos conocidos, y nunca adivina", () => {
    expect(contentTypeOf("a/index.HTML")).toBe("text/html; charset=utf-8");
    expect(contentTypeOf("LICENSE")).toBe("text/plain; charset=utf-8");
    for (const p of ["x.exe", "x.apk", "x.zip", "x.php", "x.dmg", "x.msi", "x.jar", "x.sh", "raro", "x.constructor", "x.__proto__"]) expect(contentTypeOf(p), p).toBeNull();
  });
});

describe("la huella del build", () => {
  it("es la que da sha256sum, sin código del hub", async () => {
    const made = await game();
    const dir = mkdtempSync(path.join(tmpdir(), "sgh-"));
    try {
      for (const f of GAME) {
        mkdirSync(path.dirname(path.join(dir, f.path)), { recursive: true });
        writeFileSync(path.join(dir, f.path), f.bytes);
      }
      // El comando de docs/community-games.md.
      const command = `find . -type f -printf '%P\\0' | LC_ALL=C sort -z | xargs -0 sha256sum | sha256sum`;
      expect(execFileSync("bash", ["-c", command], { cwd: dir, encoding: "utf8" }).slice(0, 64)).toBe(made.build);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  it("cambia con un byte, con un nombre y con un archivo de más", async () => {
    const { build } = await game();
    const change = async (files: SourceFile[]) => sha256(await listOf(files));
    expect(await change([GAME[0], { ...GAME[1], bytes: text("document.title = 'holb';") }])).not.toBe(build);
    expect(await change([GAME[0], { ...GAME[1], path: "js/Main.js" }])).not.toBe(build);
    expect(await change([...GAME, { path: "x.txt", bytes: text("") }])).not.toBe(build);
    expect(await change([GAME[1], GAME[0]]), "el orden no importa").toBe(build);
  });

  it("la lista tiene una sola forma", async () => {
    const list = await listOf(GAME);
    expect(parseList(list)).toHaveLength(2);
    const [a, b] = list.trimEnd().split("\n");
    const zeros = "0".repeat(64);
    const bad: [string, string][] = [
      ["malformed", `${b}\n${a}\n`],
      ["malformed", list.trimEnd()],
      ["malformed", list.toUpperCase()],
      ["malformed", `${list}\n`],
      ["duplicate", `${a}\n${a}\n`],
      ["bad_path", `${zeros}  ../x.js\n`],
      ["bad_path", `${zeros}  _sgh/frame.html\n`],
    ];
    for (const [code, value] of bad) expect(await codeOf(() => parseList(value)), JSON.stringify(value.slice(60, 120))).toBe(code);
  });
});

describe("abrir un paquete", () => {
  it("ida y vuelta", async () => {
    const made = await game();
    const pack = await open(made.bytes);
    expect(pack).toMatchObject({ build: made.build, metaHash: made.metaHash, meta: made.meta, list: made.list });
    expect(decode(pack.read(pack.files.find((f) => f.path === "js/main.js")!))).toBe("document.title = 'hola';");
  });

  /** Rearma un paquete con otro índice, como lo haría alguien que quiere engañar al servidor. */
  async function forged(change: (head: { meta: string; list: string; sizes: number[] }) => void, tail?: (body: Uint8Array) => Uint8Array) {
    const { bytes } = await game();
    const length = new DataView(bytes.buffer).getUint32(8);
    const head = JSON.parse(decode(bytes.subarray(12, 12 + length)));
    change(head);
    const coded = text(JSON.stringify(head));
    const body = bytes.subarray(12 + length);
    const rest = tail ? tail(body) : body;
    const out = new Uint8Array(12 + coded.length + rest.length);
    out.set(bytes.subarray(0, 8));
    new DataView(out.buffer).setUint32(8, coded.length);
    out.set(coded, 12);
    out.set(rest, 12 + coded.length);
    return out;
  }

  it("no cree lo que dice el índice: recalcula cada huella", async () => {
    const zeros = "0".repeat(64);
    expect(await codeOf(async () => open(await forged(() => {})))).toBe("sin error");
    expect(await codeOf(async () => open(await forged((h) => (h.list = h.list.replace(/^[0-9a-f]{64}/, zeros)))))).toBe("hash_mismatch");
    expect(await codeOf(async () => open(await forged(() => {}, (body) => body.map((b, i) => (i === 0 ? b ^ 1 : b)))))).toBe("hash_mismatch");
    expect(await codeOf(async () => open(await forged(() => {}, (body) => new Uint8Array([...body, 0])))), "bytes de más").toBe("malformed");
    expect(await codeOf(async () => open(await forged(() => {}, (body) => body.subarray(1)))), "bytes de menos").toBe("malformed");
    expect(await codeOf(async () => open(await forged((h) => (h.sizes[0] += 1)))), "tamaños corridos").toBe("malformed");
    expect(await codeOf(async () => open(await forged((h) => (h.sizes[0] = -1))))).toBe("malformed");
    expect(await codeOf(async () => open(await forged((h) => (h.sizes[0] = 1e300))))).toBe("malformed");
    expect(await codeOf(async () => open(await forged((h) => (h.sizes[0] = 10 * MB))))).toBe("file_too_big");
    expect(await codeOf(async () => open(await forged((h) => h.sizes.push(0))))).toBe("malformed");
    expect(await codeOf(async () => open(await forged((h) => (h.list = h.list.replace("js/main.js", "../main.js")))))).toBe("bad_path");
    expect(await codeOf(async () => open(await forged((h) => (h.list = h.list.replace("js/main.js", "js/main.exe")))))).toBe("bad_type");
  });

  it("basura, un índice cortado o uno enorme no lo rompen", async () => {
    const { bytes } = await game();
    for (const cut of [0, 5, 11, 12, 40, 200]) expect(await codeOf(() => open(bytes.slice(0, cut))), String(cut)).toBe("malformed");
    const huge = bytes.slice();
    new DataView(huge.buffer).setUint32(8, 0xffffffff);
    expect(await codeOf(() => readIndex(huge))).toBe("malformed");
    expect(await codeOf(() => open(text("PK\u0003\u0004 esto es un zip, no un paquete")))).toBe("malformed");
  });
});

describe("los topes", () => {
  const pack = (files: SourceFile[]) => encodePack({ meta: "{}", files, media: [] });
  const index = GAME[0];

  it("archivos, tamaño de cada uno, tamaño total y entrada", async () => {
    expect(await codeOf(() => pack([GAME[1]]))).toBe("no_index");
    expect(await codeOf(() => pack([index, { path: "a.bin", bytes: new Uint8Array(LIMITS.fileBytes + 1) }]))).toBe("file_too_big");
    expect(await codeOf(() => pack([index, ...[1, 2, 3].map((n) => ({ path: `${n}.bin`, bytes: new Uint8Array(LIMITS.fileBytes) }))]))).toBe("build_too_big");
    expect(await codeOf(() => pack([index, ...Array.from({ length: LIMITS.files }, (_, n) => ({ path: `${n}.txt`, bytes: new Uint8Array(0) }))]))).toBe("too_many");
    expect(await codeOf(() => pack([index, { path: "setup.exe", bytes: text("MZ") }]))).toBe("bad_type");
    expect(await codeOf(() => pack([index, index]))).toBe("duplicate");
  });
});

describe("preparar lo que soltó el autor", () => {
  it("saca lo que sobra, encuentra la carpeta del juego y suma una sola línea", () => {
    const out = prepareBuild([
      { path: "mi-juego/dist/index.html", bytes: GAME[0].bytes },
      { path: "mi-juego/dist/nivel.html", bytes: text("<html><HEAD lang=es><title>2</title></HEAD></html>") },
      { path: "mi-juego/dist/js/main.js", bytes: GAME[1].bytes },
      { path: "mi-juego/dist/js/main.js.map", bytes: text("{}") },
      { path: "mi-juego/README.md", bytes: text("x") },
      { path: "__MACOSX/mi-juego/._index.html", bytes: text("x") },
      { path: "mi-juego/.DS_Store", bytes: text("x") },
    ]);
    expect(out.files.map((f) => f.path)).toEqual(["index.html", "nivel.html", "js/main.js"]);
    expect(out).toMatchObject({ root: "mi-juego/dist", ignored: 4, patched: 1 });
    expect(decode(out.files[1].bytes)).toBe(`<html><HEAD lang=es>${SHIM_TAG}<title>2</title></HEAD></html>`);
  });

  it("un único HTML es el juego, se llame como se llame", () => {
    const out = prepareBuild([{ path: "snake final (2).html", bytes: text("<canvas></canvas>") }]);
    expect(out.files.map((f) => f.path)).toEqual(["index.html"]);
    expect(decode(out.files[0].bytes)).toBe(`${SHIM_TAG}<canvas></canvas>`);
  });

  it("no toca la codificación, ni se deja engañar por un comentario", () => {
    const latin = new Uint8Array([...text("<!-- <head> --><!doctype html><head><title>"), 0xf1, ...text("</title></head>")]);
    const out = withShim(latin);
    expect(out.length).toBe(latin.length + SHIM_TAG.length);
    expect(out.includes(0xf1)).toBe(true);
    expect(decode(out).indexOf(SHIM_TAG)).toBeGreaterThan(decode(out).indexOf("<!doctype"));
    expect(withShim(out), "la segunda vez no hace nada").toBe(out);
  });

  it("si hay dos juegos posibles, no elige", async () => {
    const twice = [{ path: "a/index.html", bytes: GAME[0].bytes }, { path: "b/index.html", bytes: GAME[0].bytes }];
    expect(await codeOf(() => prepareBuild(twice))).toBe("no_index");
    expect(await codeOf(() => prepareBuild([]))).toBe("no_index");
  });

  it("reconoce la basura de cada sistema", () => {
    for (const p of [".DS_Store", "a/Thumbs.db", "__MACOSX/x", "node_modules/a/b.js", "a.js.map", ".git/HEAD", "a/._b.png"]) expect(isJunk(p), p).toBe(true);
    for (const p of ["index.html", "a/map.json", "DS_Store.png"]) expect(isJunk(p), p).toBe(false);
  });
});

/** Un ZIP armado a mano, para poder mentir en cada campo. */
function zip(entries: { name: string; data: Uint8Array; method?: number; flags?: number }[]): Uint8Array {
  const chunks: Buffer[] = [];
  const central: Buffer[] = [];
  let at = 0;
  for (const { name, data, method = 8, flags = 0 } of entries) {
    const body = method === 8 ? deflateRawSync(data) : Buffer.from(data);
    const title = Buffer.from(name);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(method, 8);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt16LE(title.length, 26);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(flags, 8);
    entry.writeUInt16LE(method, 10);
    entry.writeUInt32LE(body.length, 20);
    // El tamaño real va mal a propósito: nadie lo tiene que creer.
    entry.writeUInt32LE(1, 24);
    entry.writeUInt16LE(title.length, 28);
    entry.writeUInt32LE(at, 42);
    chunks.push(local, title, body);
    central.push(entry, title);
    at += 30 + title.length + body.length;
  }
  const size = central.reduce((n, b) => n + b.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(size, 12);
  end.writeUInt32LE(at, 16);
  return new Uint8Array(Buffer.concat([...chunks, ...central, end]));
}

describe("abrir un ZIP en el navegador", () => {
  it("lee comprimidos y sin comprimir, y pasa las barras de Windows", async () => {
    const out = await unzip(zip([{ name: "juego\\index.html", data: GAME[0].bytes }, { name: "juego/js/main.js", data: GAME[1].bytes, method: 0 }, { name: "juego/js/", data: text(""), method: 0 }]));
    expect(out.map((e) => e.path)).toEqual(["juego/index.html", "juego/js/main.js"]);
    expect(decode(out[1].bytes)).toBe("document.title = 'hola';");
    expect(prepareBuild(out).files).toHaveLength(2);
  });

  it("abre uno hecho con el comando zip", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "sgh-"));
    try {
      writeFileSync(path.join(dir, "index.html"), GAME[0].bytes);
      execFileSync("python3", ["-I", "-c", "import zipfile,sys; z=zipfile.ZipFile('a.zip','w',zipfile.ZIP_DEFLATED); z.write('index.html'); z.comment=b'hola'; z.close()"], { cwd: dir });
      const { readFileSync } = await import("node:fs");
      expect((await unzip(new Uint8Array(readFileSync(path.join(dir, "a.zip")))))[0].bytes).toEqual(GAME[0].bytes);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  it("una bomba se corta antes de inflarse", async () => {
    const bomb = zip([{ name: "a.bin", data: new Uint8Array(60 * MB) }]);
    expect(bomb.length).toBeLessThan(1 * MB);
    expect(await codeOf(() => unzip(bomb))).toBe("file_too_big");
    const many = zip(Array.from({ length: 4 }, (_, n) => ({ name: `${n}.bin`, data: new Uint8Array(8 * MB) })));
    expect(["file_too_big", "build_too_big"]).toContain(await codeOf(() => unzip(many)));
  });

  it("una ruta que se sale no pasa del chequeo de nombres", async () => {
    const out = await unzip(zip([{ name: "index.html", data: GAME[0].bytes }, { name: "../../fuera.js", data: text("x") }]));
    expect(await codeOf(() => prepareBuild(out))).toBe("bad_path");
  });

  it("con contraseña, con otro método o roto, lo dice", async () => {
    expect(await codeOf(() => unzip(zip([{ name: "a.js", data: text("x"), flags: 1 }])))).toBe("malformed");
    expect(await codeOf(() => unzip(zip([{ name: "a.js", data: text("x"), method: 12 }])))).toBe("malformed");
    expect(await codeOf(() => unzip(text("no soy un zip")))).toBe("malformed");
    const cut = zip([{ name: "a.js", data: text("x".repeat(500)) }]);
    expect(await codeOf(() => unzip(cut.slice(0, cut.length - 30)))).toBe("malformed");
  });
});

it("listText ordena byte a byte, como sort con LC_ALL=C", () => {
  const files = ["b.js", "a.js", "Z.js", "ñ.js", "a/b.js", "a-b.js"].map((p) => ({ path: p, sha256: "0".repeat(64) }));
  expect(listText(files).match(/ {2}(.+)/g)!.map((l) => l.trim())).toEqual(["Z.js", "a-b.js", "a.js", "a/b.js", "b.js", "ñ.js"]);
});
