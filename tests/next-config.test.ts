import { describe, expect, it } from "vitest";
import nextConfig from "../next.config";

describe("next.config", () => {
  it("la ruta vieja de otros ecosistemas redirige para siempre (308) a Otras cadenas", async () => {
    const rules = await nextConfig.redirects!();
    expect(rules).toEqual([
      { source: "/:lang(es|en)/otros-ecosistemas", destination: "/:lang/web3/otras-cadenas", permanent: true },
      { source: "/otros-ecosistemas", destination: "/web3/otras-cadenas", permanent: true },
    ]);
  });
});
