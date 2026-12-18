import { execFileSync } from "node:child_process";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(import.meta.dirname, "..");

/** Sólo los scripts llevan permiso de ejecución: los de ports/ y scripts/. */
const EXECUTABLE = [/^ports\/.+\.(sh|py)$/, /^scripts\//];

describe("permisos de los archivos del repo", () => {
  it("nada fuera de los scripts es ejecutable", () => {
    let listing = "";
    try {
      listing = execFileSync("git", ["ls-files", "-s"], { cwd: ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
    } catch {
      // Sin git (un build sin la carpeta .git): no hay nada que revisar.
      return;
    }
    const executable = listing
      .split("\n")
      .filter((line) => line.startsWith("100755 "))
      .map((line) => line.split("\t")[1]);
    expect(executable.filter((f) => !EXECUTABLE.some((re) => re.test(f)))).toEqual([]);
  });
});
