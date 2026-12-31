import { readFileSync } from "node:fs";
import jsfxr from "jsfxr";
import { describe, expect, it } from "vitest";
import { GET as getSound } from "@/app/api/sfx/[file]/route";
import { findResources, resourcesText } from "@/lib/agents/directory";
import { DOCS } from "@/lib/agents/files";
import { hubTools, type AgentData } from "@/lib/agents/tools";
import { GAMEDEV_RESOURCES } from "@/lib/gamedev/resources";
import { LOCAL_MCP, claudeAddCommand } from "@/lib/gamedev/setup";
import { SOUND_KINDS, newSound, parseSound, renderWav, type SoundKind } from "@/lib/gamedev/sfx";
import { LOCALES } from "@/lib/i18n/config";
import { SITE_URL } from "@/lib/site";

// Generar un sonido no usa los datos del hub.
const tool = hubTools({ verifiedGames: [] } as unknown as AgentData).find((t) => t.name === "generate_sound")!;
const sound = (file: string) => getSound(new Request(`${SITE_URL}/api/sfx/${file}`), { params: Promise.resolve({ file }) });

describe("generate_sound", () => {
  it("da links a WAV que el hub sirve", async () => {
    const text = await tool.run({ kind: "jump", count: 2 });
    const urls = [...text.matchAll(/WAV: (\S+)/g)].map((m) => m[1]);
    expect(urls).toHaveLength(2);
    for (const url of urls) {
      expect(url.startsWith(`${SITE_URL}/api/sfx/`)).toBe(true);
      const response = await sound(url.split("/").pop()!);
      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toBe("audio/wav");
    }
  });

  it("da variaciones de uno que gustó, y explica un pedido mal armado", async () => {
    const code = /Code: (\S+)/.exec(await tool.run({ kind: "coin", count: 1 }))![1];
    expect((await tool.run({ variation_of: code })).match(/WAV:/g)).toHaveLength(3);
    await expect(tool.run({ variation_of: "x" })).rejects.toThrow("not the code");
    await expect(tool.run({})).rejects.toThrow('Send "kind"');
    await expect(tool.run({ kind: "trueno" })).rejects.toThrow("must be one of");
    for (const count of [0, 6, 1.5, "2"]) await expect(tool.run({ kind: "coin", count })).rejects.toThrow("whole number");
  });

  it("la guía la nombra", () => {
    expect(readFileSync(`public/${DOCS.guide}`, "utf8")).toContain("`generate_sound`");
  });
});

describe("sonidos", () => {
  it("cada tipo da un WAV que se oye", () => {
    for (const kind of Object.keys(SOUND_KINDS) as SoundKind[]) {
      const wav = renderWav(parseSound(newSound({ kind }).code)!);
      expect(String.fromCharCode(...wav.slice(0, 4)), kind).toBe("RIFF");
      const samples = new Int16Array(wav.buffer, 44);
      expect(samples.length * 2, kind).toBe(new DataView(wav.buffer).getUint32(40, true));
      expect(samples.reduce((max, s) => Math.max(max, Math.abs(s)), 0), kind).toBeGreaterThan(1000);
    }
  });

  it("una variación cambia algo que se oye", () => {
    const original = parseSound(newSound({ kind: "jump" }).code)!;
    for (let i = 0; i < 40; i++) {
      const varied = parseSound(newSound({ variationOf: original }).code)!;
      const changed = ["p_base_freq", "p_freq_ramp", "p_env_sustain", "p_env_decay"].map((name) => Math.abs(Number(varied[name]) - Number(original[name])));
      expect(Math.max(...changed)).toBeGreaterThan(0.02);
    }
  });

  it("un código con números que no son números no llega a sintetizarse", async () => {
    const def = jsfxr.sfxr.generate("jump");
    for (const bad of [NaN, Infinity]) expect(parseSound(jsfxr.sfxr.b58encode({ ...def, p_env_decay: bad }))).toBeNull();
    expect(parseSound(jsfxr.sfxr.b58encode({ ...def, wave_type: 9 }))).toBeNull();
    for (const file of ["", "x.wav", "../../etc/passwd.wav", `${"z".repeat(200)}.wav`, newSound({ kind: "coin" }).code]) expect((await sound(file)).status, file).toBe(404);
  });

  it("lo que se pasa de rango se recorta: ninguno dura más de lo que permite jsfxr", () => {
    const def = parseSound(jsfxr.sfxr.b58encode({ ...jsfxr.sfxr.generate("jump"), p_env_sustain: 5000 }))!;
    expect(def.p_env_sustain).toBe(1);
    expect(renderWav(def).length).toBeLessThan(700_000);
  });
});

describe("los servidores MCP que corren en la máquina del dev", () => {
  it("el directorio trae sus pasos, y sólo los de ellos", () => {
    for (const lang of LOCALES) {
      for (const [id, mcp] of Object.entries(LOCAL_MCP)) {
        const found = GAMEDEV_RESOURCES.filter((r) => r.id === id);
        expect(found, id).toHaveLength(1);
        expect(resourcesText(found, lang)).toContain(claudeAddCommand(mcp));
        expect(resourcesText(found, lang)).toContain("wait for their yes");
      }
      expect(resourcesText(findResources({ query: "lospec" }), lang)).not.toContain("Setup");
    }
  });

  it("el comando de Godot MCP es el mismo que da la guía", () => {
    expect(readFileSync("docs/recursos-para-crear-juegos.md", "utf8")).toContain(LOCAL_MCP["godot-mcp"].config.args.join(" "));
  });
});
