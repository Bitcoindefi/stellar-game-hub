import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "src") },
  },
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
    // Hay pruebas que cargan el SDK de Stellar varias veces desde cero: en una máquina ocupada pasan los 5 s.
    testTimeout: 30_000,
  },
});
