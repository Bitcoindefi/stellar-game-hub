import { describe, expect, it } from "vitest";
import { whereAmI } from "@/components/shell/nav";
import { LOCALES } from "@/lib/i18n/config";
import { jamsText } from "@/lib/jams/agent";
import { AI_RULES, JAM_KINDS, JAMS, JAMS_CHECKED_ON, PENDING_JAMS, type Jam } from "@/lib/jams/events";
import { dayAndMonth, daysOf, endOf, howLong, jamsAt, moment, nextJams, startOf } from "@/lib/jams/when";

const NOW = Date.parse("2027-01-02T00:00:00Z");
const HOUR = 3_600_000;
const jam = (id: string): Jam => JAMS.find((j) => j.id === id)!;

describe("los datos de las jams", () => {
  it("cada una tiene su id, su página segura y fechas en orden", () => {
    const all = [...JAMS, ...PENDING_JAMS];
    expect(new Set(all.map((j) => j.id)).size).toBe(all.length);
    for (const j of all) expect(new URL(j.url).protocol, j.id).toBe("https:");
    for (const j of JAMS) {
      for (const at of [j.starts, j.ends]) expect(at, j.id).toMatch(/^\d{4}-\d\d-\d\d(T\d\d:\d\d:\d\dZ)?$/);
      expect(endOf(j), j.id).toBeGreaterThan(startOf(j));
    }
  });

  it("el archivo de datos no trae nada que el sitio no entienda", () => {
    const shared = ["id", "name", "kind", "host", "url", "about"];
    const check = (j: object, must: string[], may: string[]) => {
      const keys = Object.keys(j);
      expect(must.filter((key) => !keys.includes(key)), JSON.stringify(j)).toEqual([]);
      expect(keys.filter((key) => ![...must, ...may].includes(key)), JSON.stringify(j)).toEqual([]);
    };
    for (const j of JAMS) check(j, [...shared, "starts", "ends"], ["place", "prize", "ai", "web"]);
    for (const j of PENDING_JAMS) check(j, [...shared, "usually"], ["ai", "web"]);
    for (const j of [...JAMS, ...PENDING_JAMS]) {
      expect(JAM_KINDS, j.id).toContain(j.kind);
      if ("ai" in j) expect(AI_RULES, j.id).toContain(j.ai);
      if ("web" in j) expect(j.web, j.id).toBe(true);
    }
    expect(JAMS_CHECKED_ON).toMatch(/^\d{4}-\d\d-\d\d$/);
  });

  it("los textos están en los dos idiomas", () => {
    for (const j of JAMS) for (const text of [j.about, j.prize, j.place]) if (text) for (const lang of LOCALES) expect(text[lang]?.trim(), `${j.id} ${lang}`).toBeTruthy();
    for (const j of PENDING_JAMS) for (const lang of LOCALES) expect(j.about[lang] && j.usually[lang], `${j.id} ${lang}`).toBeTruthy();
  });
});

describe("en qué anda cada una", () => {
  it("separa las abiertas de las que vienen, por la fecha que apura", () => {
    const { open, soon } = jamsAt(NOW);
    expect(open[0].id).toBe("ai-browser-game-jam-6");
    expect(open.map(endOf)).toEqual(open.map(endOf).sort((a, b) => a - b));
    expect(soon.map(startOf)).toEqual(soon.map(startOf).sort((a, b) => a - b));
    expect(soon.every((j) => startOf(j) > NOW)).toBe(true);
  });

  it("al cerrar desaparece, en el minuto justo", () => {
    const j = jam("ai-browser-game-jam-6");
    expect(jamsAt(endOf(j) - 1).open).toContain(j);
    expect(jamsAt(endOf(j)).open).not.toContain(j);
  });

  it("una por días enteros sigue abierta hasta que ese día termina en todos lados", () => {
    const j = jam("cordoba-game-jam-2027");
    expect(jamsAt(Date.parse("2027-02-01T02:59:00Z")).open).toContain(j);
    expect(jamsAt(Date.parse("2027-02-01T12:00:00Z")).open).not.toContain(j);
  });

  it("sin mantener se vacía, no miente", () => {
    const late = Date.parse("2030-01-01T00:00:00Z");
    expect(jamsAt(late)).toEqual({ open: [], soon: [] });
    expect(nextJams(late, 4)).toEqual([]);
  });

  it("la portada muestra las de fecha más cercana, no la que dura todo el año", () => {
    const ids = nextJams(NOW, 4).map((j) => j.id);
    expect(ids).toHaveLength(4);
    expect(ids[0]).toBe("ai-browser-game-jam-6");
    expect(ids).not.toContain("annual-jam-2027");
  });
});

describe("cómo se dice", () => {
  it("cuánto falta", () => {
    expect(howLong(71 * HOUR, "es-AR")).toBe("dentro de 2 días");
    expect(howLong(25 * HOUR, "es-AR")).toBe("dentro de 1 día");
    expect(howLong(5 * HOUR, "en-US")).toBe("in 5 hours");
    expect(howLong(7 * 24 * HOUR, "en-US")).toBe("in 7 days");
    expect(howLong(100 * 24 * HOUR, "en-US")).toBe("in 3 months");
    expect(howLong(10_000, "en-US")).toBe("in 1 minute");
  });

  it("la hora va en la zona de quien mira, y los días enteros no se corren", () => {
    const j = jam("ai-browser-game-jam-6");
    expect(dayAndMonth(j.ends, "en-US", "UTC")).toEqual({ day: "4", month: "Jan" });
    expect(dayAndMonth(j.ends, "en-US", "America/Los_Angeles").day).toBe("3");
    expect(moment(j.ends, "es-AR", "America/Argentina/Buenos_Aires")).toBe("4 de enero, 01:00");
    expect(dayAndMonth(jam("cordoba-game-jam-2027").starts, "en-US", "America/Los_Angeles").day).toBe("29");
  });
});

describe("las dos puntas", () => {
  it("no repiten el mes", () => {
    const j = jam("godot-wild-jam-101");
    expect(daysOf(j, "es-AR", "UTC")).toEqual(["8", "17 de enero"]);
    expect(daysOf(j, "en-US", "UTC")).toEqual(["January 8", "17"]);
    expect(daysOf(jam("games-for-blind-gamers-6"), "es-AR", "UTC")).toEqual(["5 de febrero", "8 de marzo"]);
  });
});

describe("para el agente", () => {
  it("dice qué piden de la IA y no anota a nadie", () => {
    const all = jamsText(NOW, { lang: "en" });
    expect(all).toContain("## Open now");
    expect(all).toContain("AI-generated content is banned");
    expect(all).toContain("up to them");
    const withAi = jamsText(NOW, { lang: "en", ai: true });
    expect(withAi).not.toContain("is banned");
    expect(withAi).toContain("Gamedev.js Jam 2027");
    expect(jamsText(NOW, { lang: "es", kind: "hackathon" })).not.toContain("[jam]");
  });
});

it("la página queda adentro de Crear", () => {
  expect(whereAmI("/jams")).toEqual({ key: "create", tab: "/jams" });
});
