import { describe, expect, it } from "vitest";
import { games } from "@/lib/games/catalog";
import {
  FRAME_PERMISSIONS,
  OPAQUE_ORIGIN,
  framePolicy,
  frameProfile,
  frameSources,
  initRoute,
  usesStellarWallet,
} from "@/lib/games/frame-policy";
import type { ChainInfo, GameManifest } from "@/lib/games/types";

const HUB = "https://stellargame.vercel.app";

function game(over: Partial<GameManifest> = {}): GameManifest {
  return {
    id: "prueba",
    title: "Prueba",
    tagline: "",
    description: "",
    genres: ["puzzle"],
    entry: "https://juego.example.com/play",
    controls: "",
    orientation: "any",
    author: { name: "Autor" },
    license: "MIT",
    origin: "third-party",
    sdk: true,
    achievements: [],
    cover: { from: "#000", to: "#111", glyph: "grid" },
    ...over,
  };
}

const stellarChain = (wallet: ChainInfo["wallet"]): ChainInfo => ({
  name: "Stellar",
  network: "testnet",
  wallet,
  spend: "none",
  assets: [],
  tradable: false,
  features: [],
});

const openSource = { upstreamUrl: "https://github.com/x/y", codeLicense: "MIT", assetsLicense: "MIT" };

describe("perfiles del iframe", () => {
  it("un juego de otro sitio corre con su propio origen y popups", () => {
    const p = framePolicy(game(), HUB);
    expect(p.profile).toBe("external");
    expect(p.sandbox.split(" ")).toEqual(
      expect.arrayContaining(["allow-scripts", "allow-same-origin", "allow-popups", "allow-popups-to-escape-sandbox"]),
    );
    expect(p.messageOrigins).toEqual(["https://juego.example.com"]);
  });

  it("un build alojado en el mismo origen que el hub nunca lleva allow-same-origin", () => {
    for (const entry of ["/games/2048/index.html", `${HUB}/games/2048/index.html`]) {
      const p = framePolicy(game({ entry, openSource }), HUB);
      expect(p.profile, entry).toBe("hosted-opaque");
      expect(p.sandbox, entry).toBe("allow-scripts allow-pointer-lock");
      expect(p.messageOrigins, entry).toEqual([OPAQUE_ORIGIN]);
    }
  });

  it("un build alojado en un origen separado recupera allow-same-origin para guardar partidas", () => {
    const p = framePolicy(game({ entry: "https://sgh-games.vercel.app/2048/", openSource }), HUB);
    expect(p.profile).toBe("hosted-origin");
    expect(p.sandbox).toBe("allow-scripts allow-same-origin allow-pointer-lock");
    expect(p.sandbox).not.toContain("allow-popups");
    expect(p.messageOrigins).toEqual(["https://sgh-games.vercel.app"]);
  });

  it("sin saber el origen del hub (render del servidor), un build alojado va al perfil opaco", () => {
    expect(frameProfile(game({ entry: "https://sgh-games.vercel.app/2048/", openSource }), null)).toBe("hosted-opaque");
    expect(frameProfile(game(), null)).toBe("external");
  });
});

describe("permisos del navegador", () => {
  const allowOf = (g: GameManifest) => framePolicy(g, HUB).allow.split("; ");

  it("todos tienen autoplay, pantalla completa y gamepad, y nada más por defecto", () => {
    expect(allowOf(game())).toEqual(["autoplay", "fullscreen", "gamepad"]);
    expect(allowOf(game({ entry: "/games/x/index.html", openSource }))).toEqual(["autoplay", "fullscreen", "gamepad"]);
  });

  it("passkeys y portapapeles sólo para juegos de Stellar que conectan una wallet", () => {
    const wallet = ["clipboard-write", "publickey-credentials-get", "publickey-credentials-create"];
    for (const w of ["required", "optional"] as const) {
      expect(allowOf(game({ chain: stellarChain(w) })), w).toEqual(expect.arrayContaining(wallet));
    }
    const none = allowOf(game({ chain: stellarChain("none") }));
    const otherChain = allowOf(game({ chain: { ...stellarChain("required"), name: "Ronin" } }));
    for (const list of [none, otherChain, allowOf(game())]) for (const p of wallet) expect(list).not.toContain(p);
  });

  it("sensores y pantalla encendida, sólo si el manifiesto los pide", () => {
    const list = allowOf(game({ permissions: ["gyroscope", "screen-wake-lock"] }));
    expect(list).toContain("gyroscope");
    expect(list).toContain("screen-wake-lock");
    expect(list).not.toContain("accelerometer");
    expect(list).not.toContain("xr-spatial-tracking");
  });

  it("en el catálogo, sólo los juegos con wallet de Stellar reciben passkeys", () => {
    for (const g of games) {
      const allow = framePolicy(g, HUB).allow;
      expect(allow.includes("publickey-credentials"), g.id).toBe(usesStellarWallet(g));
    }
  });
});

describe("a quién se le manda sgh:init", () => {
  const external = framePolicy(game({ messageOrigins: ["https://www.juego.example.com"] }), HUB);
  const opaque = framePolicy(game({ entry: "/games/x/index.html", openSource }), HUB);

  it("a un origen validado, con ese origen como destino y nunca \"*\"", () => {
    expect(initRoute(external.messageOrigins, "https://juego.example.com", false)).toEqual({
      via: "origin",
      targetOrigin: "https://juego.example.com",
    });
    expect(initRoute(external.messageOrigins, "https://www.juego.example.com", true)).toEqual({
      via: "origin",
      targetOrigin: "https://www.juego.example.com",
    });
  });

  it("a nadie si el mensaje viene de un origen que el manifiesto no declara", () => {
    for (const origin of ["https://otro.example.com", "http://juego.example.com", OPAQUE_ORIGIN, "*", ""]) {
      expect(initRoute(external.messageOrigins, origin, true), origin).toBeNull();
    }
    expect(initRoute(opaque.messageOrigins, "https://juego.example.com", true)).toBeNull();
  });

  it("a un build con origen opaco, sólo por el MessagePort del SDK", () => {
    expect(initRoute(opaque.messageOrigins, OPAQUE_ORIGIN, true)).toEqual({ via: "port" });
    expect(initRoute(opaque.messageOrigins, OPAQUE_ORIGIN, false)).toBeNull();
  });

  it("descarta messageOrigins que no son orígenes", () => {
    const p = framePolicy(game({ messageOrigins: ["no es una url", "data:text/html,x"] }), HUB);
    expect(p.messageOrigins).toEqual(["https://juego.example.com"]);
  });
});

describe("frame-src de la CSP", () => {
  it("lleva los orígenes de los juegos que se abren en iframe, sin repetir", () => {
    const list = frameSources([
      game(),
      game({ id: "b", entry: "https://juego.example.com/otra" }),
      game({ id: "c", entry: "https://bloqueado.example.com", embeddable: false }),
      game({ id: "d", entry: "/games/d/index.html", openSource }),
      game({ id: "e", entry: "https://e.example.com", messageOrigins: ["https://www.e.example.com"] }),
    ]);
    expect(list).toEqual(["https://e.example.com", "https://juego.example.com", "https://www.e.example.com"]);
  });

  it("en el catálogo, cada juego embebible tiene su origen en frame-src", () => {
    const sources = new Set(frameSources(games));
    for (const g of games) {
      if (g.embeddable === false || g.entry.startsWith("/")) continue;
      expect(sources.has(new URL(g.entry).origin), g.id).toBe(true);
    }
  });

  it("los messageOrigins y permisos del catálogo son válidos", () => {
    for (const g of games) {
      for (const o of g.messageOrigins ?? []) {
        expect(new URL(o).origin, `${g.id}: ${o}`).toBe(o);
        expect(o.startsWith("https://"), `${g.id}: ${o}`).toBe(true);
      }
      for (const p of g.permissions ?? []) expect(FRAME_PERMISSIONS, `${g.id}: ${p}`).toContain(p);
    }
  });
});
