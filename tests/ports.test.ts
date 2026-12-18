import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { games } from "@/lib/games/catalog";
import { creditsProblems } from "@/lib/games/credits";
import { EN, localize } from "@/lib/games/i18n";
import { requiresSourceOffer, section } from "@/lib/games/labels";
import { portGames, portScriptsUrl, portServedScripts, PORTS_COMMIT } from "@/lib/games/ports";
import { getDictionary } from "@/lib/i18n";

const ROOT = path.resolve(import.meta.dirname, "..");
const PUBLIC = path.join(ROOT, "public");
const local = (url: string) => path.join(PUBLIC, url);

function files(dir: string): string[] {
  return (readdirSync(dir, { recursive: true, encoding: "utf8" }) as string[])
    .map((f) => path.join(dir, f))
    .filter((f) => statSync(f).isFile());
}

const ARCHIVE = /\.(tar|tgz|zip|7z|rar|xz|bz2)$|\.tar\.\w+$/i;

describe("ports web no oficiales", () => {
  it("Pingus: la música del build son los 20 módulos que describe el texto de licencia, sin las .ogg CC BY-SA", () => {
    const js = readFileSync(local("/games/pingus/pingus.js"), "utf8");
    const music = [...js.matchAll(/filename:"[^"]*\/music\/([^"]+)"/g)].map((m) => m[1]).sort();
    const modules = music.filter((f) => /\.(it|s3m)$/.test(f));
    expect(modules).toHaveLength(20);
    // Sólo módulos y el README: ninguna pista grabada (las de Kev Bailey no están).
    expect(music.filter((f) => !modules.includes(f))).toEqual(["README"]);
    const info = portGames.find((g) => g.id === "pingus")!.openSource!;
    for (const text of [info.assetsLicense, EN.pingus.assetsLicense!]) {
      expect(text).toMatch(/\b20\b/);
      expect(text).toContain("sorcerer.it");
      expect(text).toContain("gd-matth.it");
      expect(text).toContain("Kev Bailey");
    }
    const upstream = readFileSync(path.join(ROOT, "ports/pingus/UPSTREAM.txt"), "utf8");
    for (const f of modules) expect(upstream, f).toContain(f.replace(/^pingus-\d\.it$/, "pingus-1.it"));
  });

  it("Hex-a-hop: el panel, la ficha y /creditos dicen GPL-3.0 y enlazan el texto de la GPL-3.0", () => {
    const hex = portGames.find((g) => g.id === "hex-a-hop")!;
    const info = hex.openSource!;
    const gpl3 = "/games/hex-a-hop/licenses/hex-a-hop/COPYING-GPL-3.0.txt";
    expect(info.codeLicense).toBe("GPL-3.0 (original: GPL-2.0-or-later)");
    expect(hex.license).toBe(info.codeLicense);
    expect(info.licenseTextUrl).toBe(gpl3);
    expect(hex.licenseUrl).toBe("https://www.gnu.org/licenses/gpl-3.0.html");
    expect(readFileSync(local(gpl3), "utf8")).toMatch(/GNU GENERAL PUBLIC LICENSE\s+Version 3/);
    // El texto de la GPL-2.0 del original sigue junto al build y la nota lo nombra.
    expect(existsSync(local("/games/hex-a-hop/licenses/hex-a-hop/COPYING-GPL-2.0.txt"))).toBe(true);
    expect(info.codeLicenseNote).toContain("COPYING-GPL-2.0.txt");
    const en = localize(hex, "en");
    expect(en.openSource!.codeLicense).toBe("GPL-3.0 (upstream GPL-2.0-or-later)");
    expect(en.license).toBe("GPL-3.0 (upstream GPL-2.0-or-later)");
    expect(en.openSource!.codeLicenseNote).toContain("COPYING-GPL-2.0.txt");
    expect(requiresSourceOffer(info.codeLicense)).toBe(true);
  });

  it("son Hex-a-hop, Passage y Pingus, en el catálogo, en Juegos y como port", () => {
    expect(portGames.map((g) => g.id).sort()).toEqual(["hex-a-hop", "passage", "pingus"]);
    for (const g of portGames) {
      expect(games, g.id).toContain(g);
      expect(section(g), g.id).toBe("juegos");
      expect(g.chain, g.id).toBeUndefined();
      expect(g.realMoney, g.id).toBeUndefined();
      expect(g.origin, g.id).toBe("port");
      expect(g.openSource?.port, g.id).toBe(true);
      expect(["yes", "partial", "no"], g.id).toContain(g.touch);
      expect(creditsProblems(g), g.id).toEqual([]);
    }
  });

  it("cada build trae su entrada, sus licencias y el shim antes que cualquier script", () => {
    for (const g of portGames) {
      const info = g.openSource!;
      for (const url of [g.entry, info.licenseTextUrl, info.assetsLicenseUrl, info.buildScriptsUrl, g.licenseUrl].filter((u): u is string => !!u?.startsWith("/"))) {
        expect(existsSync(local(url)), `${g.id}: ${url}`).toBe(true);
        expect(url, `${g.id}: ${url}`).toMatch(/\.(html|txt)$/);
      }
      const html = readFileSync(local(g.entry), "utf8");
      const shim = html.indexOf('<script src="/sdk/hosted-shim.js"></script>');
      expect(shim, g.id).toBeGreaterThan(-1);
      expect(html.indexOf("<script"), g.id).toBe(shim);
    }
  });

  it("son de un solo hilo: sin workers de pthreads", () => {
    for (const g of portGames) {
      const built = files(local(`/games/${g.id}`)).map((f) => path.basename(f));
      expect(built.filter((f) => /\.worker\.m?js$|pthread/i.test(f)), g.id).toEqual([]);
    }
  });

  it("ningún build carga analytics, anuncios ni scripts de otro sitio", () => {
    const banned = /googletagmanager|google-analytics\.com|adsbygoogle|googlesyndication|itunes\.apple\.com|play\.google\.com\/store/i;
    const remote = /<script\b[^>]*\bsrc\s*=\s*["']?(https?:)?\/\//i;
    for (const g of portGames) {
      for (const file of files(local(`/games/${g.id}`)).filter((f) => /\.(html?|js)$/.test(f))) {
        const text = readFileSync(file, "utf8");
        expect(banned.exec(text)?.[0], path.relative(PUBLIC, file)).toBeUndefined();
        expect(remote.exec(text)?.[0], path.relative(PUBLIC, file)).toBeUndefined();
      }
    }
  });
});

describe("el código de los ports (decisión del dueño, 2026-12-18)", () => {
  it("ports/<id>/ tiene el script, los parches y UPSTREAM.txt con el commit exacto del original", () => {
    for (const g of portGames) {
      const dir = path.join(ROOT, "ports", g.id);
      const info = g.openSource!;
      expect(existsSync(path.join(dir, "build.sh")), g.id).toBe(true);
      expect(readdirSync(path.join(dir, "patches")).filter((f) => f.endsWith(".patch")).length, g.id).toBeGreaterThan(0);
      expect(readFileSync(path.join(dir, "UPSTREAM.txt"), "utf8"), g.id).toContain(info.commit!);
    }
  });

  it("no hay tarballs ni el árbol del original: sólo archivos chicos", () => {
    for (const g of portGames) {
      for (const dir of [path.join(ROOT, "ports", g.id), local(`/games/${g.id}`)]) {
        for (const f of files(dir)) expect(ARCHIVE.test(f), path.relative(ROOT, f)).toBe(false);
      }
      for (const f of files(path.join(ROOT, "ports", g.id))) {
        expect(statSync(f).size, path.relative(ROOT, f)).toBeLessThan(100_000);
      }
    }
  });

  it("la ficha enlaza el commit exacto del original, la copia de ports/<id>/ que sirve el hub y la del repo", () => {
    for (const g of portGames) {
      const info = g.openSource!;
      expect(info.sourceUrl, g.id).toContain(info.commit!);
      // Primero la copia servida: no depende de que PORTS_COMMIT llegue a GitHub.
      expect(info.buildScriptsUrl, g.id).toBe(portServedScripts[g.id]);
      expect(info.buildScriptsUrl, g.id).toMatch(new RegExp(`^/games/${g.id}/`));
      expect(existsSync(local(info.buildScriptsUrl!)), g.id).toBe(true);
      expect(info.buildScriptsRepoUrl, g.id).toBe(portScriptsUrl(g.id));
      expect(info.buildScriptsRepoUrl, g.id).toContain(`/tree/${PORTS_COMMIT}/ports/${g.id}`);
    }
    const gpl = portGames.filter((g) => requiresSourceOffer(g.openSource!.codeLicense)).map((g) => g.id);
    expect(gpl.sort()).toEqual(["hex-a-hop", "pingus"]);
  });

  it("PORTS_COMMIT existe en este repo y tiene ports/<id>/build.sh (si el clon tiene la historia)", () => {
    let shallow = true;
    try {
      shallow = execFileSync("git", ["rev-parse", "--is-shallow-repository"], { cwd: ROOT, encoding: "utf8" }).trim() !== "false";
    } catch {
      // Sin git (un build sin la carpeta .git): no hay nada que revisar.
    }
    if (shallow) return;
    for (const g of portGames) {
      expect(() => execFileSync("git", ["cat-file", "-e", `${PORTS_COMMIT}:ports/${g.id}/build.sh`], { cwd: ROOT }), g.id).not.toThrow();
    }
  });

  it("las copias del código que viajan con el build son iguales a ports/<id>/", () => {
    const copies: Record<string, string> = { "hex-a-hop": "/games/hex-a-hop/port", passage: "/games/passage/port", pingus: "/games/pingus/source" };
    expect(Object.keys(copies).sort()).toEqual(portGames.map((g) => g.id).sort());
    for (const [id, copy] of Object.entries(copies)) {
      const dir = path.join(ROOT, "ports", id);
      for (const f of files(dir)) {
        const rel = path.relative(dir, f);
        expect(readFileSync(local(path.join(copy, rel)), "utf8"), `${id}: ${rel}`).toBe(readFileSync(f, "utf8"));
      }
    }
    expect(readFileSync(local("/games/hex-a-hop/NOTICE.txt"), "utf8")).toBe(readFileSync(path.join(ROOT, "ports/hex-a-hop/NOTICE.txt"), "utf8"));
    expect(readFileSync(local("/games/hex-a-hop/NOTICE.txt"), "utf8")).not.toMatch(/tar\.gz|tarball/);
  });
});

describe("Hex-a-hop se distribuye bajo la GPLv3 (decisión del dueño 3: el código está en otro servidor)", () => {
  const hex = portGames.find((g) => g.id === "hex-a-hop")!;

  it("trae el texto de la GPLv3 junto al de la GPLv2, y NOTICE.txt lo dice", () => {
    const dir = local("/games/hex-a-hop/licenses/hex-a-hop");
    // El COPYING del original: la GPLv2 (sin su encabezado, que upstream no trae).
    expect(readFileSync(path.join(dir, "COPYING-GPL-2.0.txt"), "utf8")).toContain("Copyright (C) 1989, 1991 Free Software Foundation");
    const v3 = readFileSync(path.join(dir, "COPYING-GPL-3.0.txt"), "utf8");
    expect(v3).toContain("Version 3, 29 June 2007");
    expect(v3).toContain("END OF TERMS AND CONDITIONS");
    const notice = readFileSync(local("/games/hex-a-hop/NOTICE.txt"), "utf8");
    expect(notice).toMatch(/General Public\s+License, version 3/);
    expect(notice).toContain("licenses/hex-a-hop/COPYING-GPL-3.0.txt");
    expect(notice).toContain(hex.openSource!.commit!);
  });

  it("la ficha lo aclara en los dos idiomas", () => {
    expect(hex.openSource!.codeLicenseNote).toMatch(/GPL-3\.0/);
    expect(localize(hex, "en").openSource!.codeLicenseNote).toMatch(/under GPL-3\.0/);
  });
});

describe("los ports en inglés", () => {
  const SPANISH = /\b(y|de|del|la|el|los|las|sin|con|fuente|fuentes|colaboradores|como|cada|gráficos|niveles|música|sonidos|dominio|público|librería|también)\b/i;

  it("tienen sus textos, y autor, titular y licencias no quedan en español", () => {
    for (const g of portGames) {
      expect(EN[g.id]?.tagline, g.id).toBeTruthy();
      expect(EN[g.id]?.controls, g.id).toBeTruthy();
      const en = localize(g, "en");
      const info = en.openSource!;
      for (const [field, text] of Object.entries({
        author: en.author.name,
        holder: info.holder,
        codeLicense: info.codeLicense,
        assetsLicense: info.assetsLicense,
        codeLicenseNote: info.codeLicenseNote ?? "",
        license: en.license,
      })) {
        expect(SPANISH.exec(text)?.[0], `${g.id}.${field}: ${text}`).toBeUndefined();
      }
    }
  });

  it("dominio público se dice en inglés", () => {
    const passage = localize(portGames.find((g) => g.id === "passage")!, "en");
    expect(passage.license).toBe("Public domain");
    expect(passage.openSource!.codeLicense).toBe("Public domain");
  });

  it("la etiqueta de port existe en los dos idiomas", () => {
    expect(getDictionary("es").chip.port).toBe("Port web no oficial");
    expect(getDictionary("en").chip.port).toBe("Unofficial web port");
  });
});
