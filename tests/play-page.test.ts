import { describe, expect, it } from "vitest";
import { playGame, playMetadata } from "@/lib/games/play-page";

describe("el launcher en el idioma de la página", () => {
  it("el título de /en/play usa el nombre en inglés", () => {
    expect(playMetadata("cuatro-en-linea", "en").title).toBe("Playing Four in a Row");
    expect(playGame("cuatro-en-linea", "en")?.title).toBe("Four in a Row");
    expect(playGame("rompecabezas", "en")?.title).toBe("Simon Tatham's Puzzles");
  });

  it("en español sigue el título de siempre", () => {
    expect(playGame("cuatro-en-linea", "es")?.title).toBe("Cuatro en línea");
    expect(String(playMetadata("cuatro-en-linea", "es").title)).toContain("Cuatro en línea");
  });

  it("no se indexa y apunta a la ficha; un id que no existe no tiene metadatos", () => {
    const meta = playMetadata("pingus", "en");
    expect(meta.robots).toEqual({ index: false });
    expect(meta.alternates?.canonical).toBe("/en/games/pingus");
    expect(playMetadata("no-existe", "en")).toEqual({});
    expect(playGame("no-existe", "en")).toBeUndefined();
  });
});
