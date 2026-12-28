import type { GamedevResource } from "./resources";

/**
 * Dónde corre cada recurso y qué puede hacer con él un agente de IA.
 *
 * El hub es un sitio: no puede instalar nada en la máquina de nadie. Lo que
 * corre ahí (Godot MCP, Blender) lo instala el agente del dev, con los pasos
 * que le da el hub. Lo único que el hub hace él mismo son los sonidos de sfxr.
 *
 * Los textos son para agentes y van en inglés.
 */
export type RunsOn = "hub" | "mcp-server" | "godot-addon" | "local-tool" | "website";

export const RUNS_ON: Record<RunsOn, string> = {
  hub: "Runs on the hub: call `generate_sound` and download the files. Nothing to install.",
  "mcp-server": "Another MCP server, which runs on the developer's machine and has to be added to the agent.",
  "godot-addon": "Goes inside a Godot project on the developer's machine. Not useful without Godot 4.",
  "local-tool": "A program or library for the developer's machine. Its README or site has the install steps.",
  website: "A website. Read it, or send the developer there. There is nothing to install.",
};

type McpConfig = { command: string; args: string[]; env?: Record<string, string> };

export type LocalMcp = {
  /** El nombre con el que se registra. */
  server: string;
  config: McpConfig;
  /** Lo que hay que tener o hacer antes, en orden. */
  steps: string[];
  notes: string[];
};

/** Los recursos que son un servidor MCP local. Los comandos salen del README de cada uno. */
export const LOCAL_MCP: Readonly<Record<string, LocalMcp>> = {
  "godot-mcp": {
    server: "godot",
    config: { command: "npx", args: ["--yes", "@tugcantopaloglu/godot-mcp"], env: { GODOT_PATH: "/path/to/godot" } },
    steps: [
      "Install Godot 4.4 or newer (4.7 matches the other Godot resources of the hub) and Node.js 18 or newer.",
      "Replace /path/to/godot with the real path of the Godot executable.",
      "Add the server to the agent and restart the agent so its tools load.",
    ],
    notes: ["It gives the agent control over the Godot project. Keep the project in git."],
  },
  "blender-mcp": {
    server: "blender",
    config: { command: "uvx", args: ["mcp-for-blender"], env: { DISABLE_TELEMETRY: "true" } },
    steps: [
      "Install Blender 3.0 or newer and uv (https://docs.astral.sh/uv/).",
      "Run `uvx mcp-for-blender install-addon`.",
      "In Blender: Edit > Preferences > Add-ons, enable \"Interface: MCP for Blender\".",
      "In the 3D viewport press N, open the \"MCP for Blender\" tab and click Start MCP Server.",
      "Add the server to the agent and restart the agent so its tools load.",
    ],
    notes: [
      "It can run any Python inside Blender. Save the file first.",
      "DISABLE_TELEMETRY turns off the anonymous usage data it sends by default. Remove it to leave that on.",
    ],
  },
};

/** Un recurso nuevo cae en el caso de su categoría sin tocar esto. */
export function runsOn(resource: GamedevResource): RunsOn {
  if (resource.id === "sfxr") return "hub";
  if (resource.id in LOCAL_MCP) return "mcp-server";
  if (resource.category === "godot") return "godot-addon";
  if (resource.id === "tiled" || new URL(resource.url).host === "github.com") return "local-tool";
  return "website";
}

/** El comando de Claude Code para sumar un servidor local. */
export function claudeAddCommand({ server, config }: LocalMcp): string {
  const env = Object.entries(config.env ?? {}).map(([key, value]) => `--env ${key}=${value} `);
  return `claude mcp add ${server} ${env.join("")}-- ${[config.command, ...config.args].join(" ")}`;
}
