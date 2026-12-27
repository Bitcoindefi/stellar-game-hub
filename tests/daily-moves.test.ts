import { expect, it } from "vitest";
import * as engine from "@/lib/replay/engine-2048";
it("carga", () => { expect(typeof engine.replay).toBe("function"); expect(engine.MAX_MOVES).toBe(8000); });
