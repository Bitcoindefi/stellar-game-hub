import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { boardAfter, SAMPLE_RUN, sampleTape } from "@/lib/daily/sample";
import { games, generalGames, getGame, shelfOf } from "@/lib/games/catalog";
import { coverIds, coverOf } from "@/lib/games/covers";
import { gistIds, gistOf } from "@/lib/games/gist";
import { galleryImages, getScreens } from "@/lib/games/screens";
import { heroGames, nextGames, shelf, type ShelfKey } from "@/lib/games/shelves";
import { trailerFor, trailerOf } from "@/lib/games/trailers";
import { communityGameIn, whereAmI } from "@/components/shell/nav";

const PUBLIC = path.resolve(__dirname, "../public");

describe("tapas", () => {
  it("cada tapa es de un juego del catálogo y su archivo existe", () => {
    for (const id of coverIds) {
      expect(getGame(id), id).toBeDefined();
      const cover = coverOf(id)!;
      const files = [cover.src, ...(cover.srcSet?.split(", ").map((part) => part.split(" ")[0]) ?? [])];
      for (const file of files) expect(existsSync(path.join(PUBLIC, file)), file).toBe(true);
    }
  });

  it("no sobra ningún archivo en public/covers", () => {
    const ids = new Set(coverIds);
    const extra = readdirSync(path.join(PUBLIC, "covers")).filter((file) => !ids.has(file.replace(/(-640)?\.(svg|webp)$/, "")));
    expect(extra).toEqual([]);
  });

  it("todos los juegos de la sección Juegos tienen la suya", () => {
    expect(generalGames.filter((g) => !coverOf(g.id)).map((g) => g.id)).toEqual([]);
  });

  it("las dibujadas no llevan texto, scripts ni nada de afuera", () => {
    for (const file of readdirSync(path.join(PUBLIC, "covers")).filter((f) => f.endsWith(".svg"))) {
      const svg = readFileSync(path.join(PUBLIC, "covers", file), "utf8");
      expect(svg, file).not.toMatch(/<(text|script|image|foreignObject)|href=|url\((?!#)/i);
    }
  });
});

describe("estantes de la portada", () => {
  const keys: ShelfKey[] = ["quick", "long", "classics"];

  it("ningún juego está en dos estantes", () => {
    const ids = keys.flatMap((key) => shelf(key).map((g) => g.id));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("ningún juego de la sección Juegos queda afuera de la portada", () => {
    const shown = new Set([...keys.flatMap((key) => shelf(key)), ...heroGames].map((g) => g.id));
    expect(generalGames.filter((g) => !shown.has(g.id)).map((g) => g.id)).toEqual([]);
  });
});

describe("otro juego, desde el launcher", () => {
  const played = { plays: 1, bestScore: 0, lastPlayedAt: 1, achievements: {} };

  it("todos ofrecen otros, de su misma sección y que abren en el hub", () => {
    for (const game of games) {
      const next = nextGames(game);
      expect(next.length, game.id).toBeGreaterThan(0);
      expect(next.length, game.id).toBeLessThanOrEqual(4);
      expect(new Set(next.map((g) => g.id)).size, game.id).toBe(next.length);
      for (const g of next) {
        expect(g.id).not.toBe(game.id);
        // Los de una cadena con un solo juego que abra acá mandan a "Juegos"; al revés, nunca.
        expect([shelfOf(game), "juegos"], `${game.id} -> ${g.id}`).toContain(shelfOf(g));
        expect(g.embeddable, `${game.id} -> ${g.id}`).not.toBe(false);
      }
    }
  });

  it("los que ya abriste van después, y una baja no aparece", () => {
    const game = getGame("panal")!;
    const [first, second] = nextGames(game);
    expect(nextGames(game, { progress: { [first.id]: played } }).map((g) => g.id)).not.toContain(first.id);
    expect(nextGames(game, { removed: new Set([second.id]) }).map((g) => g.id)).not.toContain(second.id);
    const all = Object.fromEntries(games.map((g) => [g.id, played]));
    expect(nextGames(game, { progress: all })).toHaveLength(4);
  });

  it("en una pantalla táctil van adelante los que se juegan con el dedo", () => {
    for (const game of generalGames) expect(nextGames(game, { touch: true }).map((g) => g.touch), game.id).toEqual(["yes", "yes", "yes", "yes"]);
  });
});

describe("tráilers en la tienda", () => {
  it("la portada abre con los juegos que tienen tráiler", () => {
    const withTrailer = heroGames.map((g) => trailerOf(g.id) !== null);
    expect(withTrailer).toEqual([...withTrailer].sort((a, b) => Number(b) - Number(a)));
  });

  it("el de un juego de la comunidad es el video de su autor, en el formato que subió", () => {
    const base = getGame("2048")!;
    const community = { slug: "x", author: "G", build: "", meta: "", version: 1, tx: null, players: "one" as const, credits: null, images: ["/a.webp"], texts: {} };
    const game = { ...base, id: "c-x", cover: { ...base.cover, image: "/a.webp" } };
    expect(trailerFor({ ...game, community: { ...community, video: { url: "/v.webm", type: "video/webm" } } })).toMatchObject({ webm: "/v.webm", poster: "/a.webp" });
    expect(trailerFor({ ...game, community: { ...community, video: { url: "/v.mp4", type: "video/mp4" } } })?.webm).toBeUndefined();
    expect(trailerFor({ ...game, community: { ...community, video: null } })).toBeNull();
  });
});

describe("dónde estoy", () => {
  it("la ficha de un juego de la comunidad marca lo mismo con la dirección que se ve y con la que se arma", () => {
    expect(communityGameIn("/games/c-lluvia-de-gotas")).toBe("lluvia-de-gotas");
    expect(communityGameIn("/comunidad/lluvia-de-gotas")).toBe("lluvia-de-gotas");
    expect(whereAmI("/games/c-lluvia-de-gotas")).toEqual(whereAmI("/comunidad/lluvia-de-gotas"));
  });

  it("ni el catálogo ni la lista de la comunidad son la ficha de un juego", () => {
    for (const path of ["/games/2048", "/comunidad", "/explorar", "/"]) expect(communityGameIn(path), path).toBeNull();
  });
});

describe("qué vas a hacer", () => {
  it("son tres frases en cada idioma, de juegos que existen", () => {
    for (const id of gistIds) {
      expect(getGame(id), id).toBeDefined();
      for (const lang of ["es", "en"] as const) expect(gistOf(id, lang), id).toHaveLength(3);
    }
  });

  it("los de la sección Juegos las tienen todos", () => {
    expect(generalGames.filter((g) => !gistOf(g.id, "es")).map((g) => g.id)).toEqual([]);
  });
});

describe("la cinta de la portada", () => {
  it("es una partida que el contrato vuelve a jugar en sus pruebas", () => {
    const { legal } = JSON.parse(readFileSync(path.resolve(__dirname, "../contracts/vectors/2048.json"), "utf8"));
    const vector = legal.find((run: { name: string }) => run.name === "marathon, 200 moves");
    expect({ seed: vector.seed, moves: vector.moves, count: vector.count, score: vector.score }).toEqual({ ...SAMPLE_RUN });
    expect(boardAfter(sampleTape, SAMPLE_RUN.count).score).toBe(SAMPLE_RUN.score);
  });
});

describe("capturas en inglés", () => {
  it("la galería usa las del idioma de la página, si las hay", () => {
    for (const game of games) {
      const { en } = getScreens(game.id);
      expect(galleryImages(game, "en").every((src) => src.startsWith("/screens/en/")), game.id).toBe(Boolean(en) || galleryImages(game, "en").length === 0);
      for (const src of galleryImages(game, "en")) expect(existsSync(path.join(PUBLIC, src)), src).toBe(true);
    }
  });
});
