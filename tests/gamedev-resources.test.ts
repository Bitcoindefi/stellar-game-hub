import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  GAMEDEV_RESOURCES,
  RESOURCE_CATEGORIES,
  RESOURCE_COUNT,
  RESOURCE_SOURCES,
  groupedResources,
  resourceHost,
  resourcesByCategory,
} from "@/lib/gamedev/resources";
import { RESOURCE_USES } from "@/lib/gamedev/uses";

describe("recursos de desarrollo de juegos", () => {
  it("están las tres recomendaciones y lo que sumó el hub: 20, 13, 20 y 19", () => {
    expect(RESOURCE_COUNT).toBe(72);
    expect(GAMEDEV_RESOURCES).toHaveLength(72);
    const bySource = (source: string) => GAMEDEV_RESOURCES.filter((r) => r.source === source).length;
    expect(bySource("theozguratillay")).toBe(20);
    expect(bySource("0xKense1")).toBe(13);
    expect(bySource("JamesDa55049936")).toBe(20);
    expect(bySource("hub")).toBe(19);
  });

  it("cada uno dice para qué sirve, en los dos idiomas y sin sobrantes", () => {
    expect(Object.keys(RESOURCE_USES).sort()).toEqual(GAMEDEV_RESOURCES.map((r) => r.id).sort());
    for (const r of GAMEDEV_RESOURCES) for (const lang of ["es", "en"] as const) expect(RESOURCE_USES[r.id][lang].length, `${r.id} ${lang}`).toBeGreaterThan(20);
  });

  it("los servidores MCP y las licencias son direcciones https", () => {
    for (const { id, mcp, licenseUrl } of GAMEDEV_RESOURCES) for (const url of [mcp, licenseUrl]) if (url) expect(new URL(url).protocol, id).toBe("https:");
    for (const r of GAMEDEV_RESOURCES.filter((r) => r.category === "agent")) expect(r.mcp, r.id).toBeTruthy();
  });

  it("cada entrada es un link https válido, sin credenciales", () => {
    for (const r of GAMEDEV_RESOURCES) {
      const url = new URL(r.url);
      expect(url.protocol, r.id).toBe("https:");
      expect(url.host, r.id).not.toBe("");
      expect(url.username, r.id).toBe("");
      expect(url.password, r.id).toBe("");
      // La URL guardada es exactamente la que se muestra: sin barra final ni query de más.
      expect(r.url, r.id).not.toMatch(/\/$/);
      expect(r.url, r.id).toBe(r.url.trim());
    }
  });

  it("no hay ids ni URLs repetidas", () => {
    const ids = GAMEDEV_RESOURCES.map((r) => r.id);
    expect(new Set(ids).size, "ids").toBe(ids.length);
    const urls = GAMEDEV_RESOURCES.map((r) => r.url);
    expect(new Set(urls).size, "urls").toBe(urls.length);
    // Los 20 sitios son cada uno un dominio distinto (los repos comparten github.com).
    const siteHosts = GAMEDEV_RESOURCES.filter((r) => r.source === "theozguratillay").map((r) => resourceHost(r.url));
    expect(new Set(siteHosts).size, "hosts").toBe(siteHosts.length);
  });

  it("cada entrada tiene nombre, categoría y fuente conocidas", () => {
    const categories = new Set<string>(RESOURCE_CATEGORIES);
    const sources = new Set([...Object.keys(RESOURCE_SOURCES), "hub"]);
    for (const r of GAMEDEV_RESOURCES) {
      expect(r.name.trim(), r.id).not.toBe("");
      expect(categories.has(r.category), r.id).toBe(true);
      expect(sources.has(r.source), r.id).toBe(true);
    }
  });

  it("cada recomendación lleva a su post en X", () => {
    for (const { handle, url } of Object.values(RESOURCE_SOURCES)) {
      expect(handle).toMatch(/^@/);
      expect(new URL(url).protocol).toBe("https:");
      expect(url).toMatch(/^https:\/\/x\.com\//);
    }
  });

  it("los 13 repos del pipeline 3D son de github.com y están marcados open source", () => {
    const repos = GAMEDEV_RESOURCES.filter((r) => r.source === "0xKense1");
    expect(repos).toHaveLength(13);
    for (const r of repos) {
      expect(resourceHost(r.url), r.id).toBe("github.com");
      expect(r.category, r.id).toBe("pipeline3d");
      expect(r.badge, r.id).toBe("open-source");
    }
  });
});

describe("repos de Godot", () => {
  const godot = GAMEDEV_RESOURCES.filter((r) => r.category === "godot");

  it("son de github.com, open source y revisados por el hub", () => {
    expect(godot).toHaveLength(5);
    for (const r of godot) {
      expect(resourceHost(r.url), r.id).toBe("github.com");
      expect(r.source, r.id).toBe("hub");
      expect(r.badge, r.id).toBe("open-source");
    }
  });

  it("no lista los que todavía no andan bien en la web", () => {
    // Terrain3D: su export web es experimental. maneki-vfx: sin probar en el
    // renderer Compatibility, el único de la web. La guía cuenta los dos casos.
    const urls = GAMEDEV_RESOURCES.map((r) => r.url.toLowerCase());
    for (const repo of ["tokisangames/terrain3d", "francosae/maneki-vfx"]) {
      expect(urls.some((url) => url.endsWith(repo)), repo).toBe(false);
    }
  });

  it("la guía explica cada uno, con su link", () => {
    const guide = readFileSync("docs/recursos-para-crear-juegos.md", "utf8");
    for (const r of godot) expect(guide, r.id).toContain(`<${r.url}>`);
  });
});

describe("repos para armar el juego web (@JamesDa55049936)", () => {
  const webgame = GAMEDEV_RESOURCES.filter((r) => r.source === "JamesDa55049936");
  const categories = new Set(["engine", "visual", "world", "controls", "ship"]);

  it("son 20, de github.com y en las categorías de juego web", () => {
    expect(webgame).toHaveLength(20);
    for (const r of webgame) {
      expect(resourceHost(r.url), r.id).toBe("github.com");
      expect(categories.has(r.category), r.id).toBe(true);
    }
  });

  it("están marcados open source, salvo LYGIA que es no comercial", () => {
    for (const r of webgame) {
      const expected = r.id === "lygia" ? "noncommercial" : "open-source";
      expect(r.badge, r.id).toBe(expected);
    }
    // LYGIA tiene licencia Prosperity (no comercial): dejamos a mano su licencia.
    const lygia = webgame.find((r) => r.id === "lygia");
    expect(lygia?.licenseUrl, "lygia licenseUrl").toBeTruthy();
  });

  it("la guía explica cada uno, con su link", () => {
    const guide = readFileSync("docs/recursos-para-crear-juegos.md", "utf8");
    for (const r of webgame) expect(guide, r.id).toContain(`<${r.url}>`);
  });
});

describe("helpers de recursos", () => {
  it("agrupa por categoría sin perder ni duplicar recursos", () => {
    const groups = groupedResources();
    const flat = groups.flatMap((g) => g.items);
    expect(flat).toHaveLength(RESOURCE_COUNT);
    expect(new Set(flat.map((r) => r.id)).size).toBe(RESOURCE_COUNT);
    // Cada grupo tiene al menos un recurso y sigue el orden declarado.
    for (const g of groups) expect(g.items.length).toBeGreaterThan(0);
    const order = groups.map((g) => g.category);
    expect(order).toEqual([...RESOURCE_CATEGORIES].filter((c) => resourcesByCategory(c).length > 0));
  });

  it("resourcesByCategory devuelve sólo esa categoría", () => {
    for (const category of RESOURCE_CATEGORIES) {
      for (const r of resourcesByCategory(category)) expect(r.category).toBe(category);
    }
  });

  it("resourceHost saca el www y el esquema", () => {
    expect(resourceHost("https://www.fonts.google.com/x")).toBe("fonts.google.com");
    expect(resourceHost("https://github.com/blender/cycles")).toBe("github.com");
  });
});
