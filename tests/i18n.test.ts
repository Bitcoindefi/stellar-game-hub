import { describe, expect, it } from "vitest";
import { allGenres, games, searchGames } from "@/lib/games/catalog";
import { EN, genreLabel, localize } from "@/lib/games/i18n";
import { getDictionary } from "@/lib/i18n";
import { localePath, pickLocale, splitLocale, SPANISH_SPEAKING_COUNTRIES } from "@/lib/i18n/config";
import { localeAlternates } from "@/lib/i18n/metadata";

describe("qué idioma le toca a un visitante", () => {
  it("país de habla hispana: español", () => {
    for (const country of ["AR", "MX", "ES", "CO", "CL", "PE", "UY"]) {
      expect(pickLocale({ country }), country).toBe("es");
    }
  });

  it("cualquier otro país: inglés, aunque el navegador esté en español", () => {
    for (const country of ["US", "BR", "DE", "JP", "GB", "FR", "IN", "NG"]) {
      expect(pickLocale({ country, acceptLanguage: "es-AR,es;q=0.9" }), country).toBe("en");
    }
  });

  it("la elección del selector le gana al país", () => {
    expect(pickLocale({ cookie: "es", country: "US" })).toBe("es");
    expect(pickLocale({ cookie: "en", country: "AR" })).toBe("en");
  });

  it("una cookie con un valor raro se ignora", () => {
    expect(pickLocale({ cookie: "fr", country: "AR" })).toBe("es");
    expect(pickLocale({ cookie: "../../x", country: "US" })).toBe("en");
  });

  it("sin país conocido decide el idioma del navegador", () => {
    expect(pickLocale({ acceptLanguage: "es-ES,es;q=0.9,en;q=0.8" })).toBe("es");
    expect(pickLocale({ acceptLanguage: "en-US,en;q=0.9" })).toBe("en");
    expect(pickLocale({ country: "XX", acceptLanguage: "pt-BR" })).toBe("en");
    expect(pickLocale({ country: "", acceptLanguage: "es" })).toBe("es");
  });

  it("sin ningún dato, español", () => {
    expect(pickLocale({})).toBe("es");
  });

  it("acepta el código de país en minúsculas", () => {
    expect(pickLocale({ country: "ar" })).toBe("es");
    expect(pickLocale({ country: "us" })).toBe("en");
  });

  it("la lista de países tiene los 21 de habla hispana", () => {
    expect(SPANISH_SPEAKING_COUNTRIES.size).toBe(21);
    expect(SPANISH_SPEAKING_COUNTRIES.has("BR")).toBe(false);
    expect(SPANISH_SPEAKING_COUNTRIES.has("US")).toBe(false);
  });
});

describe("rutas con idioma", () => {
  it("separa el prefijo de idioma", () => {
    expect(splitLocale("/en/games/runa")).toEqual(["en", "/games/runa"]);
    expect(splitLocale("/es")).toEqual(["es", "/"]);
    expect(splitLocale("/games/runa")).toEqual([null, "/games/runa"]);
    expect(splitLocale("/")).toEqual([null, "/"]);
    // "english" o "esto" no son prefijos de idioma.
    expect(splitLocale("/english")).toEqual([null, "/english"]);
  });

  it("antepone el idioma a una ruta interna", () => {
    expect(localePath("en", "/")).toBe("/en");
    expect(localePath("es", "/explorar?q=uno")).toBe("/es/explorar?q=uno");
    expect(localePath("en", "https://example.com")).toBe("https://example.com");
  });

  it("arma canonical y hreflang de una página", () => {
    expect(localeAlternates("en", "/games/runa")).toEqual({
      canonical: "/en/games/runa",
      languages: { es: "/es/games/runa", en: "/en/games/runa", "x-default": "/games/runa" },
    });
  });
});

/** Recorre un diccionario y devuelve "ruta: tipo" de cada hoja. */
function shape(value: unknown, path = ""): string[] {
  if (Array.isArray(value)) return [`${path}: array`];
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([key, child]) => shape(child, path ? `${path}.${key}` : key));
  }
  return [`${path}: ${typeof value}`];
}

describe("diccionarios", () => {
  const es = getDictionary("es");
  const en = getDictionary("en");

  it("inglés y español tienen las mismas claves, con el mismo tipo", () => {
    expect(shape(en).sort()).toEqual(shape(es).sort());
  });

  it("ningún texto quedó vacío", () => {
    for (const dict of [es, en]) {
      const strings = JSON.stringify(dict, (_, v) => (typeof v === "string" && v.trim() === "" ? "__VACIO__" : v));
      expect(strings).not.toContain("__VACIO__");
    }
  });

  it("el inglés no arrastra texto en español", () => {
    // El botón de idioma nombra al otro idioma en ese idioma, a propósito.
    const { switchLanguage, otherLanguage, ...nav } = en.nav;
    expect(switchLanguage).toBe("Cambiar a español");
    expect(otherLanguage).toBe("Español");
    // Apagón es el nombre de un juego: no se traduce.
    expect(JSON.stringify({ ...en, nav }).replaceAll("Apagón", "")).not.toMatch(/[áéíóúñ¿¡]/i);
  });

  it("los plurales cambian con la cantidad", () => {
    expect(es.common.plays(1)).toBe("1 partida");
    expect(es.common.plays(3)).toBe("3 partidas");
    expect(en.common.plays(1)).toBe("1 session");
    expect(en.common.plays(3)).toBe("3 sessions");
    expect(en.explore.count(26, 26)).toBe("26 games");
    expect(en.explore.count(2, 26)).toBe("2 of 26 games");
  });
});

describe("catálogo en inglés", () => {
  it("cada juego tiene su texto en inglés", () => {
    for (const g of games) {
      expect(EN[g.id], g.id).toBeDefined();
      expect(EN[g.id].tagline.trim(), g.id).not.toBe("");
      expect(EN[g.id].description.length, g.id).toBeGreaterThan(40);
    }
  });

  it("no sobran textos de juegos que ya no están", () => {
    const known = new Set(games.map((g) => g.id));
    for (const id of Object.keys(EN)) expect(known.has(id), id).toBe(true);
  });

  it("las características de Stellar están todas traducidas, en el mismo orden", () => {
    for (const g of games) {
      const features = g.chain?.features;
      if (!features) continue;
      expect(EN[g.id].features?.length ?? 0, g.id).toBe(features.length);
    }
  });

  it("los logros están todos traducidos", () => {
    for (const g of games) {
      for (const a of g.achievements) {
        const en = EN[g.id].achievements?.[a.id];
        expect(en?.title, `${g.id}/${a.id}`).toBeTruthy();
        expect(en?.description, `${g.id}/${a.id}`).toBeTruthy();
      }
      expect(localize(g, "en").achievements.map((a) => a.id)).toEqual(g.achievements.map((a) => a.id));
    }
  });

  it("nada de lo que se muestra en inglés queda en español", () => {
    for (const g of games) {
      const shown = localize(g, "en");
      const text = [
        shown.tagline,
        shown.description,
        shown.controls,
        shown.license,
        shown.source,
        ...(shown.chain?.features ?? []),
      ].join(" ");
      expect(text, g.id).not.toMatch(/[áéíóúñ¿¡]|\bpuesto\b|\bSeguí\b/i);
    }
  });

  it("en español el manifiesto no cambia", () => {
    for (const g of games) expect(localize(g, "es")).toBe(g);
  });

  it("los géneros se traducen para mostrar pero conservan su clave interna", () => {
    for (const genre of allGenres) expect(genreLabel(genre, "en"), genre).not.toMatch(/[áéíóúñ]/);
    expect(genreLabel("Cartas", "en")).toBe("Cards");
    expect(genreLabel("Cartas", "es")).toBe("Cartas");
    expect(localize(games[0], "en").genres).toEqual(games[0].genres);
  });

  it("traduce el origen y la licencia", () => {
    const chickenz = localize(games.find((g) => g.id === "chickenz")!, "en");
    expect(chickenz.source).toBe("Stellar Hacks: ZK Gaming, 1st place");
    const kalien = localize(games.find((g) => g.id === "kalien")!, "en");
    expect(kalien.license).toBe("No published license");
    expect(kalien.source).toBe("Stellar ecosystem directory");
  });

  it("la búsqueda en inglés encuentra por los textos en inglés", () => {
    expect(searchGames("cards", games, "en").length).toBeGreaterThan(0);
    expect(searchGames("fog of war", games, "en").map((g) => g.id)).toContain("lantern-chess");
    expect(searchGames("niebla", games, "en")).toEqual([]);
    expect(searchGames("niebla", games, "es").map((g) => g.id)).toContain("lantern-chess");
  });
});

describe("el aviso de compras con dinero real", () => {
  it("dice lo que pidió el dueño, en español y en inglés", () => {
    const es = getDictionary("es");
    const en = getDictionary("en");
    expect(es.game.realMoneyText(true)).toBe("Tiene compras con dinero real y premios al azar.");
    expect(en.game.realMoneyText(true)).toBe("It has real-money purchases and random prizes.");
    expect(es.game.realMoneyText(false)).not.toMatch(/azar/);
    expect(en.game.realMoneyText(false)).not.toMatch(/random/);
  });
});
