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

  it("los builds de /games/ llevan un sandbox obligatorio: abiertos directo no corren con el origen del hub", async () => {
    const rules = await nextConfig.headers!();
    const enforced = rules.filter((r) => r.headers.some((h) => h.key === "Content-Security-Policy"));
    // Una sola regla, sólo en /games/, y sólo con sandbox (sin allow-same-origin ni popups).
    expect(enforced.map((r) => r.source)).toEqual(["/games/:path*"]);
    expect(enforced[0].headers.find((h) => h.key === "Content-Security-Policy")?.value).toBe("sandbox allow-scripts allow-pointer-lock");
    // El resto de la CSP, frame-ancestors incluido, sigue en Report-Only.
    const games = rules.filter((r) => r.source === "/games/:path*").flatMap((r) => r.headers);
    expect(games.find((h) => h.key === "Content-Security-Policy-Report-Only")?.value).toContain("frame-ancestors");
  });
});
