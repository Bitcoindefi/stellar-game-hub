import { describe, expect, it } from "vitest";
import { screenButton } from "@/lib/games/screen-mode";

describe("botón de pantalla del launcher", () => {
  it("con Fullscreen API, pantalla completa; sin ella (iPhone), modo ampliado", () => {
    expect(screenButton({ fullscreenEnabled: true, playable: true })).toBe("fullscreen");
    expect(screenButton({ fullscreenEnabled: false, playable: true })).toBe("expand");
  });

  it("sin juego que agrandar o antes de hidratar, ninguno", () => {
    expect(screenButton({ fullscreenEnabled: false, playable: false })).toBeNull();
    expect(screenButton({ fullscreenEnabled: true, playable: false })).toBeNull();
    // En el servidor no se sabe: no se dibuja un botón que después cambia.
    expect(screenButton({ fullscreenEnabled: null, playable: true })).toBeNull();
  });
});
