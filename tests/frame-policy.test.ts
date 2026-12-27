import { describe, expect, it, vi } from "vitest";
import { games } from "@/lib/games/catalog";
import {
  FRAME_PERMISSIONS,
  OPAQUE_ORIGIN,
  ORIGINS,
  cameraSources,
  deliverInit,
  frameMessageDecision,
  framePolicy,
  frameProfile,
  frameSources,
  freshFrameDoc,
  initRoute,
  isHubOrigin,
  parseOriginList,
  playerUrl,
  secureOrigin,
  usesHubSdk,
  usesStellarWallet,
  type FrameDocState,
  type FrameMessageInput,
  type OriginConfig,
} from "@/lib/games/frame-policy";
import type { ChainInfo, GameManifest } from "@/lib/games/types";
import { SITE_URL } from "@/lib/site";

const HUB = "https://stellargame.vercel.app";
const PREVIEW = "https://stellar-game-hub-git-algo-bitcoindefi.vercel.app";
const GAMES = "https://sgh-games.vercel.app";
/** La configuración de cuando exista el origen de juegos. */
const WITH_GAMES: OriginConfig = { hubOrigins: [HUB], gamesOrigins: [GAMES] };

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

const openSource = {
  holder: "X",
  upstreamUrl: "https://github.com/x/y",
  codeLicense: "MIT",
  licenseTextUrl: "/games/y/LICENSE.txt",
  assetsLicense: "MIT",
};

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
      const p = framePolicy(game({ entry, openSource }), HUB, WITH_GAMES);
      expect(p.profile, entry).toBe("hosted-opaque");
      expect(p.sandbox, entry).toBe("allow-scripts allow-pointer-lock");
      expect(p.messageOrigins, entry).toEqual([OPAQUE_ORIGIN]);
    }
  });

  it("un build alojado en el origen de juegos declarado recupera allow-same-origin para guardar partidas", () => {
    const p = framePolicy(game({ entry: `${GAMES}/2048/index.html`, openSource }), HUB, WITH_GAMES);
    expect(p.profile).toBe("hosted-origin");
    expect(p.sandbox).toBe("allow-scripts allow-same-origin allow-pointer-lock");
    expect(p.sandbox).not.toContain("allow-popups");
    expect(p.messageOrigins).toEqual([GAMES]);
  });

  it("un build alojado en un origen que no está en la lista de juegos va al perfil opaco", () => {
    const entry = "https://otro-origen.vercel.app/2048/index.html";
    expect(frameProfile(game({ entry, openSource }), HUB, WITH_GAMES)).toBe("hosted-opaque");
    // Sin origen de juegos configurado (hoy), ninguno recupera allow-same-origin.
    expect(frameProfile(game({ entry: `${GAMES}/2048/index.html`, openSource }), HUB, { hubOrigins: [HUB], gamesOrigins: [] })).toBe(
      "hosted-opaque",
    );
  });

  it("una preview que abre un build con la URL de producción no le da el origen del hub", () => {
    const entry = `${HUB}/games/2048/index.html`;
    for (const hub of [PREVIEW, "http://127.0.0.1:3000", "http://localhost:3000", "https://otro-alias.example.com"]) {
      const p = framePolicy(game({ entry, openSource }), hub, WITH_GAMES);
      expect(p.profile, hub).toBe("hosted-opaque");
      expect(p.sandbox, hub).not.toContain("allow-same-origin");
    }
    // Con la configuración real, producción es siempre un origen del hub.
    expect(frameProfile(game({ entry: `${SITE_URL}/games/x/index.html`, openSource }), PREVIEW)).toBe("hosted-opaque");
  });

  it("un juego externo cuya entrada está en un origen del hub también va al perfil opaco", () => {
    for (const entry of [`${HUB}/games/x/index.html`, "http://localhost:3000/games/x/index.html"]) {
      const p = framePolicy(game({ entry }), PREVIEW, WITH_GAMES);
      expect(p.profile, entry).toBe("hosted-opaque");
      expect(p.sandbox, entry).not.toContain("allow-same-origin");
      expect(p.sandbox, entry).not.toContain("allow-popups");
    }
    // Y el origen de la página actual, aunque no esté en la lista.
    expect(frameProfile(game({ entry: `${PREVIEW}/x` }), PREVIEW, WITH_GAMES)).toBe("hosted-opaque");
  });

  it("si el origen de juegos coincide con uno del hub, gana el hub", () => {
    const config: OriginConfig = { hubOrigins: [HUB], gamesOrigins: [HUB] };
    expect(frameProfile(game({ entry: `${HUB}/games/x/index.html`, openSource }), PREVIEW, config)).toBe("hosted-opaque");
  });

  it("sin saber el origen del hub (render del servidor), un build alojado va al perfil opaco", () => {
    expect(frameProfile(game({ entry: `${GAMES}/2048/index.html`, openSource }), null, WITH_GAMES)).toBe("hosted-opaque");
    expect(frameProfile(game(), null, WITH_GAMES)).toBe("external");
  });
});

describe("orígenes del hub y de juegos", () => {
  it("producción siempre es un origen del hub, y loopback también", () => {
    expect(ORIGINS.hubOrigins).toContain(new URL(SITE_URL).origin);
    for (const o of [SITE_URL, "http://localhost:3000", "http://127.0.0.1:4420", "http://[::1]:3000"]) {
      expect(isHubOrigin(o, null), o).toBe(true);
    }
    expect(isHubOrigin("http://juegos.localhost:4421", null)).toBe(false);
    expect(isHubOrigin(GAMES, HUB)).toBe(false);
  });

  it("la lista de orígenes acepta hosts sueltos y descarta lo que no es https", () => {
    expect(parseOriginList("a.vercel.app, https://b.example.com/ruta  http://c.example.com,,")).toEqual([
      "https://a.vercel.app",
      "https://b.example.com",
    ]);
    expect(parseOriginList("http://juegos.localhost:4421")).toEqual(["http://juegos.localhost:4421"]);
    expect(parseOriginList(undefined)).toEqual([]);
  });

  it("secureOrigin: https, o http sólo en loopback", () => {
    expect(secureOrigin("https://x.example.com/a")).toBe("https://x.example.com");
    expect(secureOrigin("http://127.0.0.1:4420/a")).toBe("http://127.0.0.1:4420");
    for (const bad of ["http://www.example.com", "ftp://x.example.com", "data:text/html,x", "no es una url"]) {
      expect(secureOrigin(bad), bad).toBeNull();
    }
  });
});

describe("permisos del navegador", () => {
  const allowOf = (g: GameManifest) => framePolicy(g, HUB, WITH_GAMES).allow.split("; ");

  it("todos tienen autoplay, pantalla completa y gamepad; los externos, además, portapapeles", () => {
    expect(allowOf(game())).toEqual(["autoplay", "fullscreen", "gamepad", "clipboard-write"]);
    expect(allowOf(game({ entry: "/games/x/index.html", openSource }))).toEqual(["autoplay", "fullscreen", "gamepad"]);
    expect(allowOf(game({ entry: `${GAMES}/x/index.html`, openSource }))).toEqual(["autoplay", "fullscreen", "gamepad"]);
  });

  it("Space Tokens conserva el portapapeles para copiar el link del badge", () => {
    const spaceTokens = games.find((g) => g.id === "space-tokens")!;
    expect(spaceTokens.chain).toBeUndefined();
    expect(framePolicy(spaceTokens, HUB).allow.split("; ")).toContain("clipboard-write");
  });

  it("un build alojado tiene portapapeles sólo si el manifiesto lo pide", () => {
    expect(allowOf(game({ entry: "/games/x/index.html", openSource, permissions: ["clipboard-write"] }))).toContain("clipboard-write");
  });

  it("passkeys sólo para juegos de Stellar que conectan una wallet", () => {
    const passkeys = ["publickey-credentials-get", "publickey-credentials-create"];
    for (const w of ["required", "optional"] as const) {
      expect(allowOf(game({ chain: stellarChain(w) })), w).toEqual(expect.arrayContaining([...passkeys, "clipboard-write"]));
    }
    const none = allowOf(game({ chain: stellarChain("none") }));
    const otherChain = allowOf(game({ chain: { ...stellarChain("required"), name: "Ronin" } }));
    for (const list of [none, otherChain, allowOf(game())]) for (const p of passkeys) expect(list).not.toContain(p);
  });

  it("no repite permisos", () => {
    const list = allowOf(game({ chain: stellarChain("required"), permissions: ["clipboard-write"] }));
    expect(new Set(list).size).toBe(list.length);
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

  it("descarta messageOrigins http: no reciben mensajes ni entran en frame-src", () => {
    const g = game({ messageOrigins: ["http://www.juego.example.com", "https://www.juego.example.com"] });
    expect(framePolicy(g, HUB).messageOrigins).toEqual(["https://juego.example.com", "https://www.juego.example.com"]);
    expect(frameSources([g])).not.toContain("http://www.juego.example.com");
    expect(initRoute(framePolicy(g, HUB).messageOrigins, "http://www.juego.example.com", true)).toBeNull();
  });
});

describe("qué mensajes del iframe acepta el hub", () => {
  const frame = { id: "ventana del iframe" };
  const opaque = framePolicy(game({ entry: "/games/x/index.html", openSource }), HUB).messageOrigins;
  const external = framePolicy(game(), HUB).messageOrigins;
  const doc = (over: Partial<FrameDocState> = {}): FrameDocState => ({ ...freshFrameDoc(), ...over });
  const input = (over: Partial<FrameMessageInput> = {}): FrameMessageInput => ({
    source: frame,
    frameWindow: frame,
    origin: OPAQUE_ORIGIN,
    ports: 1,
    type: "sgh:ready",
    messageOrigins: opaque,
    doc: doc(),
    sdk: true,
    ...over,
  });

  it("a un juego sin SDK no le contesta sgh:ready ni le acepta puntajes, sólo sgh:open", () => {
    const hostedOrigin = framePolicy(game({ entry: `${GAMES}/x/index.html`, openSource }), HUB, WITH_GAMES).messageOrigins;
    expect(hostedOrigin).toEqual([GAMES]);
    const cases = [
      { messageOrigins: opaque, origin: OPAQUE_ORIGIN },
      { messageOrigins: hostedOrigin, origin: GAMES },
      { messageOrigins: external, origin: "https://juego.example.com" },
    ];
    for (const c of cases) {
      for (const type of ["sgh:ready", "sgh:score", "sgh:gameover", "sgh:record", "sgh:achievement"]) {
        expect(frameMessageDecision(input({ ...c, type, sdk: false })), `${c.origin} ${type}`).toEqual({ accept: false });
      }
      expect(frameMessageDecision(input({ ...c, type: "sgh:open", ports: 0, sdk: false })), c.origin).toEqual({ accept: true, init: null });
      // El mismo sgh:ready, con SDK, sí recibe el init.
      expect(frameMessageDecision(input({ ...c, sdk: true })), c.origin).toMatchObject({ accept: true });
    }
  });

  it("los juegos alojados de terceros del catálogo reciben sgh:init sólo si su ficha los habilita (hostedSdk)", () => {
    const hosted = games.filter((g) => g.entry.startsWith("/games/") && g.origin !== "original");
    expect(hosted.length).toBeGreaterThan(0);
    // La lista de habilitados son las fichas con `hostedSdk`: cada juego se suma en su archivo.
    const enabled = hosted.filter((g) => g.hostedSdk).map((g) => g.id);
    expect(hosted.filter((g) => g.sdk).map((g) => g.id)).toEqual(enabled);
    for (const g of hosted) {
      const policy = framePolicy(g, HUB);
      const decision = frameMessageDecision(
        input({ messageOrigins: policy.messageOrigins, origin: policy.messageOrigins[0], sdk: usesHubSdk(g) }),
      );
      if (enabled.includes(g.id)) expect(decision, g.id).toEqual({ accept: true, init: { via: "port" } });
      else expect(decision, g.id).toEqual({ accept: false });
    }
  });

  it("hostedSdk va sólo en builds de terceros que sirve el hub", () => {
    for (const g of games.filter((x) => x.hostedSdk)) {
      expect(g.entry, g.id).toMatch(/^\/games\//);
      expect(g.origin, g.id).not.toBe("original");
    }
  });

  it("un build de terceros alojado no habla con el hub sólo por decir sdk: true", () => {
    const entry = "/games/x/index.html";
    for (const origin of ["third-party", "port", "community"] as const) {
      expect(usesHubSdk(game({ entry, openSource, origin })), origin).toBe(false);
      expect(usesHubSdk(game({ entry, openSource, origin, hostedSdk: true })), origin).toBe(true);
      expect(usesHubSdk(game({ entry, openSource, origin, hostedSdk: true, sdk: false })), origin).toBe(false);
      // También si la entrada es absoluta, en el origen de juegos.
      expect(usesHubSdk(game({ entry: `${GAMES}/games/x/index.html`, origin }), WITH_GAMES), origin).toBe(false);
    }
    // Los propios y los que corren desde su sitio, como siempre: lo dice `sdk`.
    expect(usesHubSdk(game({ entry, openSource, origin: "original" }))).toBe(true);
    expect(usesHubSdk(game())).toBe(true);
    expect(usesHubSdk(game({ sdk: false }))).toBe(false);
  });

  it("un juego alojado habilitado pasa por las mismas comprobaciones de origen que el resto", () => {
    const g = game({ entry: "/games/x/index.html", openSource, hostedSdk: true });
    const sdk = usesHubSdk(g);
    const config: OriginConfig = { ...WITH_GAMES, gamesOrigin: GAMES };
    const { messageOrigins } = framePolicy(g, HUB, config);
    expect(messageOrigins).toEqual([GAMES]);
    // Los datos del jugador salen sólo hacia el origen de juegos, nunca a "*".
    expect(frameMessageDecision(input({ messageOrigins, origin: GAMES, sdk }))).toEqual({
      accept: true,
      init: { via: "origin", targetOrigin: GAMES },
    });
    for (const origin of [HUB, OPAQUE_ORIGIN, "https://otro.example.com"]) {
      expect(frameMessageDecision(input({ messageOrigins, origin, sdk })), origin).toEqual({ accept: false });
    }
    expect(frameMessageDecision(input({ messageOrigins, origin: GAMES, sdk, source: { id: "otra ventana" } }))).toEqual({ accept: false });
  });

  it("sólo de la ventana del iframe", () => {
    expect(frameMessageDecision(input({ source: { id: "otra ventana" } }))).toEqual({ accept: false });
    expect(frameMessageDecision(input({ source: null, frameWindow: null }))).toEqual({ accept: false });
    expect(frameMessageDecision(input({ source: undefined, frameWindow: undefined }))).toEqual({ accept: false });
  });

  it("sólo de un origen de la política", () => {
    expect(frameMessageDecision(input({ origin: "https://juego.example.com" }))).toEqual({ accept: false });
    expect(frameMessageDecision(input({ messageOrigins: external, origin: OPAQUE_ORIGIN }))).toEqual({ accept: false });
    expect(frameMessageDecision(input({ messageOrigins: external, origin: "https://otro.example.com" }))).toEqual({ accept: false });
  });

  it("con origen opaco, contesta el primer sgh:ready por el puerto, antes o después del load", () => {
    for (const loads of [0, 1]) {
      expect(frameMessageDecision(input({ doc: doc({ loads }) })), String(loads)).toEqual({ accept: true, init: { via: "port" } });
    }
    expect(frameMessageDecision(input({ ports: 0 }))).toEqual({ accept: true, init: null });
  });

  it("con origen opaco, un segundo sgh:ready no recibe los datos del jugador", () => {
    expect(frameMessageDecision(input({ doc: doc({ readyAnswered: true }) }))).toEqual({ accept: false });
    expect(frameMessageDecision(input({ doc: doc({ loads: 1, readyAnswered: true }) }))).toEqual({ accept: false });
  });

  it("con origen opaco, después de un segundo load (el iframe navegó) no se acepta nada", () => {
    for (const type of ["sgh:ready", "sgh:score", "sgh:gameover", "sgh:record", "sgh:achievement"]) {
      expect(frameMessageDecision(input({ type, doc: doc({ loads: 2 }) })), type).toEqual({ accept: false });
      expect(frameMessageDecision(input({ type, doc: doc({ loads: 2, readyAnswered: true }) })), type).toEqual({ accept: false });
    }
  });

  it("con origen opaco, sgh:open (un link del juego) pasa también desde una página posterior", () => {
    // El índice de Rompecabezas abre js/net.html: el iframe ya va por el segundo load.
    for (const loads of [1, 2, 5]) {
      expect(frameMessageDecision(input({ type: "sgh:open", ports: 0, doc: doc({ loads, readyAnswered: true }) })), String(loads)).toEqual({
        accept: true,
        init: null,
      });
    }
    // Pero sólo de la ventana del iframe y de un origen de la política.
    expect(frameMessageDecision(input({ type: "sgh:open", source: { id: "otra" }, doc: doc({ loads: 2 }) }))).toEqual({ accept: false });
    expect(frameMessageDecision(input({ type: "sgh:open", origin: "https://otro.example.com", doc: doc({ loads: 2 }) }))).toEqual({
      accept: false,
    });
    // Las señales del SDK de esa página siguen sin pasar.
    for (const type of ["sgh:ready", "sgh:score"]) {
      expect(frameMessageDecision(input({ type, doc: doc({ loads: 2 }) })), type).toEqual({ accept: false });
    }
  });

  it("con origen opaco, los eventos del primer documento pasan", () => {
    for (const type of ["sgh:score", "sgh:gameover", "sgh:record", "sgh:achievement"]) {
      expect(frameMessageDecision(input({ type, doc: doc({ loads: 1, readyAnswered: true }) })), type).toEqual({
        accept: true,
        init: null,
      });
    }
  });

  it("con origen concreto, cada página del juego vuelve a recibir el init en su origen", () => {
    const decision = frameMessageDecision(
      input({ messageOrigins: external, origin: "https://juego.example.com", ports: 0, doc: doc({ loads: 3, readyAnswered: true }) }),
    );
    expect(decision).toEqual({ accept: true, init: { via: "origin", targetOrigin: "https://juego.example.com" } });
  });

  it("el init sale por la ruta elegida y nunca con \"*\"", () => {
    const win = { postMessage: vi.fn() };
    const port = { postMessage: vi.fn() };
    const init = { type: "sgh:init" };

    expect(deliverInit({ via: "origin", targetOrigin: "https://juego.example.com" }, init, win, [port])).toBe(true);
    expect(win.postMessage).toHaveBeenCalledWith(init, "https://juego.example.com");
    expect(port.postMessage).not.toHaveBeenCalled();

    win.postMessage.mockClear();
    expect(deliverInit({ via: "port" }, init, win, [port])).toBe(true);
    expect(port.postMessage).toHaveBeenCalledWith(init);
    expect(win.postMessage).not.toHaveBeenCalled();

    port.postMessage.mockClear();
    expect(deliverInit(null, init, win, [port])).toBe(false);
    expect(deliverInit({ via: "port" }, init, win, [])).toBe(false);
    expect(deliverInit({ via: "origin", targetOrigin: "https://juego.example.com" }, init, null, [port])).toBe(false);
    expect(win.postMessage).not.toHaveBeenCalled();
    expect(port.postMessage).not.toHaveBeenCalled();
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

  it("la cámara va sólo a un juego de otro sitio que la pide", () => {
    const asks = { permissions: ["camera" as const] };
    const config: OriginConfig = { ...WITH_GAMES, gamesOrigin: GAMES };
    const allows = (g: GameManifest) => framePolicy(g, HUB, config).allow.split("; ").includes("camera");
    expect(allows(game(asks))).toBe(true);
    expect(allows(game())).toBe(false);
    // Ni un build que sirve el hub ni uno de la comunidad, aunque la pidan.
    const never = [
      game({ ...asks, entry: "/games/x/index.html", openSource }),
      game({ ...asks, entry: `${GAMES}/games/x/index.html` }),
      game({ ...asks, entry: "/community/x-1/1/index.html", origin: "community-build" }),
    ];
    for (const g of never) expect(allows(g), g.entry).toBe(false);
    expect(cameraSources([game(asks), game(), ...never], config)).toEqual(["https://juego.example.com"]);
    expect(cameraSources([game({ ...asks, embeddable: false }), game({ ...asks, entry: "http://juego.example.com" })], config)).toEqual([]);
    expect(cameraSources(games)).toEqual(["https://martiall.vercel.app"]);
  });

  it("los builds alojados del catálogo apuntan a un archivo, no a una carpeta", () => {
    for (const g of games) {
      if (!g.entry.startsWith("/") && g.openSource === undefined) continue;
      const { pathname } = new URL(g.entry, SITE_URL);
      expect(pathname, g.id).toMatch(/\/[^/]+\.[a-z0-9]+$/i);
    }
  });
});

describe("la URL del reproductor", () => {
  const port = game({ id: "pingus", entry: "/games/pingus/index.html", origin: "port" });

  it("todo juego que sirve el hub recibe el idioma de la página, sea port o no", () => {
    const none: OriginConfig = { hubOrigins: [HUB], gamesOrigins: [] };
    expect(playerUrl(port, "es", none)).toBe("/games/pingus/index.html?lang=es");
    expect(playerUrl(port, "en", none)).toBe("/games/pingus/index.html?lang=en");
    expect(playerUrl(port, "en", { ...WITH_GAMES, gamesOrigin: GAMES })).toBe(`${GAMES}/games/pingus/index.html?lang=en`);
    const hosted = game({ id: "2048", entry: "/games/2048/index.html", origin: "third-party" });
    expect(playerUrl(hosted, "es", none)).toBe("/games/2048/index.html?lang=es");
    expect(playerUrl(hosted, "en", { ...WITH_GAMES, gamesOrigin: GAMES })).toBe(`${GAMES}/games/2048/index.html?lang=en`);
    expect(playerUrl({ ...hosted, entry: "/games/2048/index.html?a=1" }, "en", none)).toBe("/games/2048/index.html?a=1&lang=en");
  });

  it("los juegos externos cargan su entrada tal cual", () => {
    const external = game();
    expect(playerUrl(external, "en", ORIGINS)).toBe(external.entry);
    for (const g of games.filter((x) => !x.entry.startsWith("/games/") && !x.takesLang)) {
      for (const lang of ["es", "en"]) expect(playerUrl(g, lang, ORIGINS), g.id).toBe(g.entry);
    }
  });

  it("un juego externo que lee ?lang= recibe el de la página, una sola vez", () => {
    const talks = (entry: string) => playerUrl({ ...game(), entry, takesLang: true }, "en", ORIGINS);
    expect(talks("https://juego.example/")).toBe("https://juego.example/?lang=en");
    expect(talks("https://juego.example/?a=1")).toBe("https://juego.example/?a=1&lang=en");
    expect(talks("https://juego.example/?lang=es&a=1")).toBe("https://juego.example/?lang=en&a=1");
    expect(games.filter((g) => g.takesLang).map((g) => g.id).sort()).toEqual(["human-vs-bots", "space-tokens"]);
  });

  it("todos los juegos alojados del catálogo llevan el idioma", () => {
    const hosted = games.filter((g) => g.entry.startsWith("/games/"));
    expect(hosted.length).toBeGreaterThanOrEqual(11);
    for (const g of hosted) for (const lang of ["es", "en"]) expect(playerUrl(g, lang, ORIGINS), g.id).toMatch(new RegExp(`\\?lang=${lang}$`));
  });
});
