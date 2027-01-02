import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { localize } from "@/lib/games/i18n";
import {
  allGenres,
  featuredGames,
  games,
  gamesByGenre,
  getGame,
  generalGames,
  otherChainGames,
  relatedGames,
  searchGames,
  stellarWeb3Games,
  web3Games,
  zkGamingWinners,
} from "@/lib/games/catalog";
import { isOtherChain, needsAgeGate, playableWithoutWallet, realMoneyNotice, requiresSourceOffer, section, sourceOfferMissing } from "@/lib/games/labels";
import { getScreens, primaryImage } from "@/lib/games/screens";
import screensManifest from "@/lib/games/screens.json";
import { isExternal } from "@/lib/games/types";

const PUBLIC = path.resolve(import.meta.dirname, "..", "public");

describe("catálogo", () => {
  it("no repite ids y todos sirven como segmento de URL", () => {
    const ids = games.map((g) => g.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it("cada juego apunta a una URL https o a un build local", () => {
    for (const g of games) {
      if (isExternal(g)) expect(() => new URL(g.entry), g.id).not.toThrow();
      else expect(g.entry, g.id).toMatch(/^\/games\//);
      expect(g.entry.startsWith("http://"), `${g.id} usa http sin TLS`).toBe(false);
    }
  });

  it("los links de cada ficha son URLs válidas", () => {
    for (const g of games) {
      for (const url of [g.author.url, g.licenseUrl, g.repoUrl, g.websiteUrl, g.cover.image]) {
        if (url) expect(url, g.id).toMatch(/^https:\/\//);
      }
    }
  });

  it("todos tienen lo que la tienda muestra", () => {
    for (const g of games) {
      expect(g.title.trim(), g.id).not.toBe("");
      expect(g.tagline.trim(), g.id).not.toBe("");
      expect(g.description.length, g.id).toBeGreaterThan(40);
      expect(g.genres.length, g.id).toBeGreaterThan(0);
      expect(g.cover.from, g.id).toMatch(/^#[0-9a-f]{6}$/i);
      expect(g.cover.to, g.id).toMatch(/^#[0-9a-f]{6}$/i);
      if (g.releasedAt) expect(Number.isNaN(Date.parse(g.releasedAt)), g.id).toBe(false);
    }
  });

  it("los logros de un juego no repiten id, y sólo los declara un juego con SDK", () => {
    for (const g of games) {
      const ids = g.achievements.map((a) => a.id);
      expect(new Set(ids).size, g.id).toBe(ids.length);
      if (ids.length) expect(g.sdk, g.id).toBe(true);
    }
  });

  it("hay destacados para la marquesina", () => {
    expect(featuredGames.length).toBeGreaterThanOrEqual(2);
  });

  it("el podio de ZK Gaming sale en orden de puesto", () => {
    expect(zkGamingWinners.map((g) => g.id)).toEqual(["chickenz", "xray-games", "stellar-poker", "cosmic-coder", "zkarcade"]);
  });

  it("los géneros van del que más juegos tiene al que menos", () => {
    const counts = allGenres.map((genre) => gamesByGenre(genre).length);
    expect(counts.every((n) => n > 0)).toBe(true);
    expect(counts).toEqual([...counts].sort((a, b) => b - a));
  });

  it("getGame devuelve undefined para un id que no existe", () => {
    expect(getGame("runa")?.title).toBe("Runa");
    expect(getGame("no-existe")).toBeUndefined();
  });
});

describe("secciones: Juegos y Web3", () => {
  it("cada juego está en una sola sección, y entre las dos están todos", () => {
    expect(generalGames.length + web3Games.length).toBe(games.length);
    for (const g of generalGames) expect(web3Games, g.id).not.toContain(g);
    expect(stellarWeb3Games.length + otherChainGames.length).toBe(web3Games.length);
  });

  it("'origin' dice sólo quién lo hizo", () => {
    for (const g of games) expect(["original", "port", "third-party", "community"], g.id).toContain(g.origin);
  });

  it("un juego Web3 siempre dice qué hace en la cadena", () => {
    for (const g of web3Games) {
      const c = g.chain!;
      expect(c.name.trim(), g.id).not.toBe("");
      expect(["testnet", "mainnet", "sin confirmar"], g.id).toContain(c.network);
      expect(["required", "optional", "none"], g.id).toContain(c.wallet);
      expect(["none", "optional", "required"], g.id).toContain(c.spend);
      // Si algo se negocia fuera del juego, tiene que haber un NFT o un token.
      if (c.tradable) expect(c.assets.some((a) => a === "nft" || a === "token"), g.id).toBe(true);
    }
  });

  it("cada build alojado en el hub dice su licencia y, si la licencia lo pide, enlaza el código exacto", () => {
    for (const g of games) {
      if (g.origin === "port") expect(g.openSource?.port, `${g.id}: un port lleva openSource.port`).toBe(true);
      if (isExternal(g)) continue;
      expect(g.openSource, `${g.id}: un build local necesita openSource`).toBeDefined();
      const info = g.openSource!;
      if (requiresSourceOffer(info.codeLicense)) expect(info.sourceUrl, g.id).toMatch(/^https:\/\//);
      expect(sourceOfferMissing(info), g.id).toBe(false);
    }
  });

  it("fuera de testnet, un juego con NFTs o tokens cuenta como negociable", () => {
    // Si alguno de verdad no se puede negociar (un NFT intransferible), que
    // quede anotado acá con la fuente, no apagado en silencio.
    for (const g of web3Games) {
      const c = g.chain!;
      if (c.network !== "testnet" && c.assets.some((a) => a === "nft" || a === "token")) expect(c.tradable, g.id).toBe(true);
    }
  });

  it("vender con dinero real sólo se declara en juegos que muestran el aviso", () => {
    // El aviso antes de jugar existe sólo para Web3. Un juego de "Juegos" con
    // compras reales necesitaría su propio aviso antes de entrar al catálogo.
    for (const g of generalGames) expect(g.realMoney, g.id).toBeUndefined();
  });

  it("Katsociety cobra en la red real: pide 18+ y lleva el aviso de premios al azar; Kale Grab Rush sigue con 18+", () => {
    // Decisiones del dueño. Katsociety (2027-01-02): su tienda cobra USDC en la
    // red pública, y eso pide 18+. El Farol Dorado, un premio al azar pagado con
    // Huellitas, sólo suma el aviso (2026-12-18). Kale: token de mainnet con la
    // red sin confirmar.
    const kat = getGame("katsociety")!;
    expect(kat.chain?.network).toBe("mainnet");
    expect(needsAgeGate(kat)).toBe(true);
    for (const text of [kat.description, localize(kat, "en").description, ...kat.chain!.features]) expect(text).not.toMatch(/testnet|Cosmos Pay/);
    expect(realMoneyNotice(kat)).toEqual({ randomRewards: true });
    const kale = getGame("kale-grab-rush")!;
    expect(kale.chain?.network).toBe("sin confirmar");
    expect(needsAgeGate(kale)).toBe(true);
  });

  it("Runa y Katsociety van en Web3; Human vs Bots y Space Tokens, en Juegos", () => {
    // Decisión del dueño, 2026-12-18.
    expect(section(getGame("runa")!)).toBe("web3");
    expect(section(getGame("katsociety")!)).toBe("web3");
    expect(section(getGame("human-vs-bots")!)).toBe("juegos");
    expect(section(getGame("space-tokens")!)).toBe("juegos");
  });

  it("Space Tokens se describe como es hoy: exploración y diplomacia, con incursiones opcionales y avisadas", () => {
    const st = getGame("space-tokens")!;
    expect(st.genres).not.toContain("Shooter");
    expect(st.entry).toBe("https://spacetokens.vercel.app/?lang=es");
    const en = localize(st, "en");
    // La ficha dice que hay combate, que se avisa y que se apaga; nunca lo niega.
    expect(st.description).toMatch(/incursiones cortas de corsarios: siempre se avisan antes de saltar y se pueden apagar/);
    expect(en.description).toMatch(/corsair raids: you're always warned before the jump and you can turn them off/);
    expect(st.description).not.toMatch(/no hay combate/i);
    expect(en.description).not.toMatch(/no combat/i);
    // El resto se sigue presentando como exploración: ni el lema ni los logros hablan de pelear.
    for (const g of [st, en]) {
      const text = [g.tagline, ...g.achievements.flatMap((a) => [a.title, a.description])].join(" ");
      expect(text, g.tagline).not.toMatch(/dispar|corsario|arma|rescate|fire|corsair|weapon|rescue|battle|batalla/i);
    }
    expect(st.achievements.find((a) => a.id === "firstRescue")?.title).toBe("Primer contacto");
    expect(en.achievements.find((a) => a.id === "firstRescue")?.title).toBe("First contact");
  });
});

describe("juegos de otras cadenas", () => {
  it("van al final del catálogo, después de todo lo de Stellar", () => {
    const firstOther = games.findIndex(isOtherChain);
    expect(firstOther).toBeGreaterThan(0);
    expect(games.slice(firstOther).every(isOtherChain)).toBe(true);
    expect(games.slice(0, firstOther).some(isOtherChain)).toBe(false);
  });

  it("ninguno se presenta como de Stellar ni se destaca en la tienda", () => {
    for (const g of otherChainGames) {
      expect(g.origin, g.id).toBe("third-party");
      expect(g.featured ?? false, g.id).toBe(false);
      expect(g.chain!.name, g.id).not.toMatch(/stellar/i);
    }
    expect(featuredGames.some(isOtherChain)).toBe(false);
    expect(zkGamingWinners.some(isOtherChain)).toBe(false);
  });

  it("se abren siempre en su sitio y no reportan nada al hub", () => {
    for (const g of otherChainGames) {
      expect(g.embeddable, g.id).toBe(false);
      expect(isExternal(g), g.id).toBe(true);
      expect(g.sdk, g.id).toBe(false);
      expect(g.achievements, g.id).toEqual([]);
    }
  });

  it("cubren varios ecosistemas distintos", () => {
    const chains = new Set(otherChainGames.map((g) => g.chain!.name));
    expect(chains.size).toBeGreaterThanOrEqual(5);
  });

  it("'sin wallet' cuenta a los que no exigen conectar una", () => {
    for (const g of otherChainGames) expect(playableWithoutWallet(g), g.id).toBe(g.chain!.wallet !== "required");
  });

  it("la búsqueda encuentra por el nombre de la cadena", () => {
    const first = otherChainGames[0];
    expect(searchGames(first.chain!.name, games).map((g) => g.id)).toContain(first.id);
    // Sin pedirlo, la búsqueda no sale de la sección "Juegos".
    expect(searchGames(first.chain!.name).some((g) => g.chain)).toBe(false);
  });
});

describe("búsqueda", () => {
  it("sin texto devuelve toda la sección \"Juegos\"", () => {
    expect(searchGames("   ")).toEqual(generalGames);
    expect(searchGames("   ", games)).toHaveLength(games.length);
  });

  it("los parecidos no cruzan de una sección a otra ni de una cadena a otra", () => {
    for (const g of games) {
      for (const r of relatedGames(g, 10)) {
        expect(section(r), `${g.id} -> ${r.id}`).toBe(section(g));
        expect(isOtherChain(r), `${g.id} -> ${r.id}`).toBe(isOtherChain(g));
      }
    }
  });

  it("no distingue mayúsculas ni tildes", () => {
    expect(searchGames("RUNA", games).map((g) => g.id)).toContain("runa");
    expect(searchGames("exploracion").map((g) => g.id)).toContain("space-tokens");
    expect(searchGames("Exploración").map((g) => g.id)).toEqual(searchGames("exploracion").map((g) => g.id));
  });

  it("pone primero a los que coinciden por título", () => {
    expect(searchGames("poker", games)[0].title.toLowerCase()).toContain("poker");
  });

  it("busca también por autor", () => {
    expect(searchGames("kalepail", games).map((g) => g.id)).toEqual(["kalien"]);
    // Sin lista, busca sólo en "Juegos": Kalien es Web3.
    expect(searchGames("kalepail")).toEqual([]);
  });

  it("devuelve vacío si nada coincide", () => {
    expect(searchGames("zzzz-no-existe")).toEqual([]);
  });
});

describe("juegos parecidos", () => {
  it("nunca incluye al propio juego y respeta el límite", () => {
    for (const g of games) {
      const related = relatedGames(g, 4);
      expect(related.length).toBeLessThanOrEqual(4);
      expect(related.map((r) => r.id)).not.toContain(g.id);
      for (const r of related) expect(r.genres.some((x) => g.genres.includes(x)), `${g.id} -> ${r.id}`).toBe(true);
    }
  });
});

describe("capturas", () => {
  const known = new Set(games.map((g) => g.id));

  it("el manifiesto sólo nombra juegos del catálogo", () => {
    for (const id of Object.keys(screensManifest)) expect(known.has(id), id).toBe(true);
  });

  it("cada captura del manifiesto existe en public/", () => {
    for (const g of games) {
      const { wide, tall } = getScreens(g.id);
      for (const file of [...wide, ...(tall ? [tall] : [])]) {
        expect(file, g.id).toMatch(new RegExp(`^/screens/${g.id}/`));
        expect(existsSync(path.join(PUBLIC, file)), file).toBe(true);
      }
    }
  });

  it("un juego sin capturas cae a su arte propio, y si no tiene, a null", () => {
    const fake = { ...games[0], id: "sin-capturas", cover: { ...games[0].cover, image: undefined } };
    expect(primaryImage(fake)).toBeNull();
    expect(primaryImage({ ...fake, cover: { ...fake.cover, image: "https://example.com/a.png" } })).toBe("https://example.com/a.png");
  });
});
