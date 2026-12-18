import { describe, expect, it } from "vitest";
import nextConfig from "../next.config";

describe("next.config", () => {
  it("la ruta vieja de otros ecosistemas redirige para siempre (308) a Otras cadenas; /legal, a la página de bajas", async () => {
    // Sin NEXT_PUBLIC_GAMES_ORIGIN no hay reglas del origen de juegos (ver routing.test.ts).
    const rules = await nextConfig.redirects!();
    expect(rules).toEqual([
      { source: "/:lang(es|en)/otros-ecosistemas", destination: "/:lang/web3/otras-cadenas", permanent: true },
      { source: "/otros-ecosistemas", destination: "/web3/otras-cadenas", permanent: true },
      { source: "/:lang(es|en)/legal", destination: "/:lang/legal/takedown", permanent: false },
    ]);
  });
});
