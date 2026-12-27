import { existsSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { games } from "@/lib/games/catalog";
import { trailerOf } from "@/lib/games/trailers";
import manifest from "@/lib/games/trailers.json";
import { MAX_BYTES, MAX_SOUND_BYTES, pickFrames } from "../scripts/trailers/montage";

const ROOT = path.resolve(import.meta.dirname, "..");
const DIR = path.join(ROOT, "public", "trailers");
const ids = Object.keys(manifest);
const size = (url: string) => statSync(path.join(ROOT, "public", url)).size;

describe("tráilers", () => {
  it("cada uno es de un juego del catálogo, y no hay carpetas de más", () => {
    for (const id of ids) expect(games.some((g) => g.id === id), id).toBe(true);
    expect(readdirSync(DIR).sort()).toEqual([...ids].sort());
  });

  it("los planos de cada uno están escritos, para poder rehacerlo", () => {
    for (const id of ids) expect(existsSync(path.join(ROOT, "scripts", "trailers", `${id}.mjs`)), id).toBe(true);
  });

  it("duran de 12 a 20 segundos y ningún archivo pesa de más", () => {
    let total = 0;
    for (const id of ids) {
      const { webm, mp4, poster, seconds } = trailerOf(id)!;
      expect(seconds, id).toBeGreaterThanOrEqual(12);
      expect(seconds, id).toBeLessThanOrEqual(20);
      for (const file of [webm, mp4]) expect(size(file), file).toBeLessThanOrEqual(MAX_BYTES);
      expect(size(poster), poster).toBeLessThan(250_000);
      total += size(webm) + size(mp4) + size(poster);
    }
    expect(total).toBeLessThan(40_000_000);
  });

  it("los que tienen versión con sonido: de 30 a 45 segundos, 6 MB por archivo como mucho", () => {
    let total = 0;
    for (const id of ids) {
      const { sound } = trailerOf(id)!;
      if (!sound) continue;
      expect(sound.seconds, id).toBeGreaterThanOrEqual(30);
      expect(sound.seconds, id).toBeLessThanOrEqual(45);
      for (const file of [sound.webm, sound.mp4]) expect(size(file), file).toBeLessThanOrEqual(MAX_SOUND_BYTES);
      expect(size(sound.poster), sound.poster).toBeLessThan(250_000);
      total += size(sound.webm) + size(sound.mp4) + size(sound.poster);
    }
    expect(total).toBeLessThan(65_000_000);
  });

  it("cuentan lo que se ve en los dos idiomas", () => {
    for (const id of ids) {
      const { alt } = trailerOf(id)!;
      expect(alt.es.length, id).toBeGreaterThan(40);
      expect(alt.en.length, id).toBeGreaterThan(40);
    }
  });

  it("un juego sin tráiler da null", () => {
    expect(trailerOf("no-existe")).toBeNull();
    expect(trailerOf("constructor")).toBeNull();
  });
});

describe("montaje", () => {
  const plan = { seconds: 1, take: "start" as const, from: 0 };

  it("toma los cuadros de la punta pedida", () => {
    expect(pickFrames(90, plan)).toEqual(Array.from({ length: 30 }, (_, i) => i));
    expect(pickFrames(90, { ...plan, take: "end" })[0]).toBe(60);
    expect(pickFrames(90, { ...plan, from: 1 })[0]).toBe(30);
    expect(pickFrames(90, { ...plan, take: "end", from: 1 })[0]).toBe(30);
  });

  it("si la toma quedó corta, repite el último", () => {
    expect(pickFrames(10, plan).slice(8, 12)).toEqual([8, 9, 9, 9]);
    expect(() => pickFrames(0, plan)).toThrow();
  });
});
