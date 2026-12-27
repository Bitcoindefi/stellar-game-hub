import { describe, expect, it } from "vitest";
import nextConfig from "../next.config";
import { games } from "@/lib/games/catalog";
import { SANDBOX, type OriginConfig } from "@/lib/games/frame-policy";
import { BASE_HEADERS, gamesCsp, gamesSandboxRules, hubCsp, NO_CAMERA, PERMISSIONS_POLICY, permissionsPolicy, securityHeaderRules } from "@/lib/security-headers";

/** "a b; c d" -> { a: ["b"], c: ["d"] } */
function parse(csp: string): Record<string, string[]> {
  return Object.fromEntries(
    csp.split(";").map((d) => {
      const [name, ...values] = d.trim().split(/\s+/);
      return [name, values];
    }),
  );
}

describe("headers de seguridad", () => {
  it("todas las respuestas llevan nosniff y Referrer-Policy, y una sola Permissions-Policy", () => {
    const [all] = securityHeaderRules();
    expect(all.source).toBe("/((?!community/).*)");
    const keys = all.headers.map((h) => h.key);
    expect(keys).toEqual(["X-Content-Type-Options", "Referrer-Policy"]);
    expect(BASE_HEADERS[0].value).toBe("nosniff");
    const policies = (path: string) =>
      securityHeaderRules()
        .filter((r) => new RegExp(`^${r.source.replace("/:path*", "/.*")}$`).test(path))
        .flatMap((r) => r.headers.filter((h) => h.key === "Permissions-Policy").map((h) => h.value));
    for (const path of ["/", "/es/play/martiall", "/api/rankings"]) expect(policies(path), path).toEqual([PERMISSIONS_POLICY]);
    // La cámara es de una página del hub. Un build abierto directo no la puede pedir.
    for (const path of ["/games/2048/index.html", "/sdk/hub-sdk.js"]) expect(policies(path), path).toEqual([NO_CAMERA]);
    expect(policies("/community/x/y/index.html"), "trae la suya, más estricta").toEqual([]);
  });

  it("Permissions-Policy apaga lo que nadie usa y no le quita a los juegos lo que pueden pedir", () => {
    for (const off of ["microphone=()", "geolocation=()"]) expect(PERMISSIONS_POLICY).toContain(off);
    // La cámara, a Martiall y a nadie más. Sin juegos que la pidan, apagada del todo.
    expect(PERMISSIONS_POLICY).toContain('camera=(self "https://martiall.vercel.app"),');
    expect(permissionsPolicy([])).toContain("camera=(),");
    for (const kept of [
      "fullscreen",
      "autoplay",
      "gamepad",
      "publickey-credentials",
      "clipboard-write",
      "accelerometer",
      "gyroscope",
      "screen-wake-lock",
      "payment",
    ]) {
      expect(PERMISSIONS_POLICY, kept).not.toContain(kept);
    }
  });

  it("la CSP va sólo en Report-Only, también frame-ancestors, y sin COOP ni COEP", () => {
    const all = securityHeaderRules().flatMap((r) => r.headers.map((h) => h.key));
    expect(all).toContain("Content-Security-Policy-Report-Only");
    expect(all).not.toContain("Content-Security-Policy");
    expect(all).not.toContain("X-Frame-Options");
    expect(all).not.toContain("Cross-Origin-Embedder-Policy");
    expect(all).not.toContain("Cross-Origin-Opener-Policy");
  });

  it("la CSP del hub deja embeber sólo a los juegos del catálogo y permite WebAssembly", () => {
    const csp = parse(hubCsp(["https://juego.example.com"]));
    expect(csp["frame-ancestors"]).toEqual(["'self'"]);
    expect(csp["frame-src"]).toEqual(expect.arrayContaining(["'self'", "https://juego.example.com"]));
    expect(csp["script-src"]).toContain("'wasm-unsafe-eval'");
    expect(csp["script-src"]).not.toContain("'unsafe-eval'");
    expect(csp["object-src"]).toEqual(["'none'"]);
    expect(csp["connect-src"]).toEqual(expect.arrayContaining(["'self'", "https://soroban-testnet.stellar.org"]));
  });

  it("eval y websocket sólo en desarrollo; vercel.live sólo en previews", () => {
    const dev = parse(hubCsp([], { dev: true }));
    expect(dev["script-src"]).toContain("'unsafe-eval'");
    expect(dev["connect-src"]).toContain("ws:");
    const preview = parse(hubCsp([], { preview: true }));
    expect(preview["script-src"]).toContain("https://vercel.live");
    expect(preview["frame-src"]).toContain("https://vercel.live");
    expect(hubCsp([])).not.toContain("vercel.live");
  });

  it("la regla del hub no toca los builds alojados ni el SDK; esos tienen la suya", () => {
    const [, hub, local] = securityHeaderRules();
    const re = new RegExp(`^${hub.source}$`);
    for (const p of ["/", "/es", "/es/games/katsociety", "/en/play/kalien", "/api/rankings"]) expect(re.test(p), p).toBe(true);
    for (const p of ["/games/2048/index.html", "/sdk/hub-sdk.js"]) expect(re.test(p), p).toBe(false);
    expect(local.source).toBe("/games/:path*");
    const csp = parse(gamesCsp());
    expect(csp["script-src"]).toEqual(expect.arrayContaining(["'wasm-unsafe-eval'", "'unsafe-eval'"]));
    expect(csp["frame-ancestors"]).toEqual(["'self'"]);
  });

  it("un origen de juegos separado deja que lo embeba el hub, no sólo él mismo", () => {
    const hubs = ["https://stellargame.vercel.app", "http://127.0.0.1:3000"];
    const csp = parse(gamesCsp(hubs));
    expect(csp["frame-ancestors"]).toEqual(hubs);
    expect(csp["frame-ancestors"]).not.toContain("'self'");
  });

  it("frame-src del hub sale del catálogo", () => {
    const hub = securityHeaderRules()[1].headers.find((h) => h.key === "Content-Security-Policy-Report-Only")!.value;
    const katsociety = games.find((g) => g.id === "katsociety")!;
    expect(parse(hub)["frame-src"]).toContain(new URL(katsociety.entry).origin);
  });

  it("next.config aplica estas reglas antes que las propias", async () => {
    const rules = await nextConfig.headers!();
    expect(rules.slice(0, securityHeaderRules().length).map((r) => r.source)).toEqual(securityHeaderRules().map((r) => r.source));
  });
});

describe("sandbox obligatorio de los builds alojados", () => {
  const HUB_ONLY: OriginConfig = { hubOrigins: ["https://stellargame.vercel.app"], gamesOrigins: [], gamesOrigin: null };
  const WITH_GAMES: OriginConfig = {
    hubOrigins: ["https://stellargame.vercel.app"],
    gamesOrigins: ["https://sgh-juegos.vercel.app"],
    gamesOrigin: "https://sgh-juegos.vercel.app",
  };

  it("sin origen de juegos, /games/ va con el mismo sandbox que el iframe opaco y sin allow-same-origin", () => {
    const rules = gamesSandboxRules(HUB_ONLY);
    expect(rules).toHaveLength(1);
    expect(rules[0].source).toBe("/games/:path*");
    expect(rules[0].headers).toEqual([{ key: "Content-Security-Policy", value: `sandbox ${SANDBOX["hosted-opaque"]}` }]);
    expect(rules[0].headers[0].value).not.toContain("allow-same-origin");
    expect(rules[0].headers[0].value).not.toContain("allow-popups");
    // Es una CSP obligatoria (sandbox no existe en Report-Only) que sólo lleva sandbox.
    expect(rules[0].headers[0].value).not.toContain(";");
  });

  it("con origen de juegos: allow-same-origin sólo en el host de juegos; el hub sigue opaco", () => {
    const [hub, games] = gamesSandboxRules(WITH_GAMES);
    const host = [{ type: "host", value: "sgh-juegos\\.vercel\\.app" }];
    expect(hub).toMatchObject({ source: "/games/:path*", missing: host });
    expect(hub.headers[0].value).toBe(`sandbox ${SANDBOX["hosted-opaque"]}`);
    expect(games).toMatchObject({ source: "/games/:path*", has: host });
    expect(games.headers[0].value).toBe(`sandbox ${SANDBOX["hosted-origin"]}`);
  });
});
