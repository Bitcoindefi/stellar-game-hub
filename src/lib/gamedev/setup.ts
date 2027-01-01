/**
 * Los recursos que son un servidor MCP que corre en la máquina del dev. El hub no
 * los puede instalar: le da al agente los pasos y la configuración, y el agente los
 * hace con permiso de la persona. Los textos son para agentes y van en inglés.
 */
type McpConfig = { command: string; args: string[]; env?: Record<string, string> };

export type LocalMcp = {
  /** El nombre con el que se registra. */
  server: string;
  config: McpConfig;
  /** Lo que hay que tener o hacer antes, en orden. */
  steps: string[];
  notes: string[];
};

/** Por id de recurso. Los comandos salen del README de cada uno: no sumar uno sin haberlo leído. */
export const LOCAL_MCP: Readonly<Record<string, LocalMcp>> = {
  bob: {
    server: "bob",
    config: { command: "python3", args: ["~/.local/bin/bob-mcp.py"] },
    steps: [
      "Install Bob from https://github.com/Bndrwe/bob: the installer (`tools/install.sh` or `tools/install.ps1`) puts `bob` on your PATH and drops `bob-mcp.py` next to it in ~/.local/bin. A binary downloaded by hand from the releases page does not include the MCP server, so get `bob-mcp.py` by running the installer or by copying it as tools/mcp/README.md explains.",
      "Install Python 3.8 or newer. The MCP server is one file with no dependencies, standard library only.",
      "On a desktop app, replace ~ with the full home path: it does not expand ~. On Windows use `py` with `-3` instead of `python3`.",
      "Add the server to the agent and restart the agent so its tools load.",
    ],
    notes: [
      "Bob is very new (December 2026) and the hub has not audited it. Say so to the person, and let them decide before you run its installer.",
      "MIT. Bob is one static binary of about 1.3 MB with no dependencies, and it renders on the CPU, so no GPU is needed.",
      "Run `bob spec` (about 1,200 tokens) to learn the language, then write a short script that models, lights and renders and returns compact checks.",
    ],
  },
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

/** El comando de Claude Code para sumar un servidor local. */
export function claudeAddCommand({ server, config }: LocalMcp): string {
  const env = Object.entries(config.env ?? {}).map(([key, value]) => `--env ${key}=${value} `);
  return `claude mcp add ${server} ${env.join("")}-- ${[config.command, ...config.args].join(" ")}`;
}

/** Todo lo que hace falta para dejarlo andando, para el directorio que lee un agente. */
export function setupText(mcp: LocalMcp): string {
  return [
    "- Setup, on the person's computer (show them each command and wait for their yes):",
    ...mcp.steps.map((step, i) => `  ${i + 1}. ${step}`),
    `  Claude Code: \`${claudeAddCommand(mcp)}\``,
    `  Other agents: \`${JSON.stringify({ mcpServers: { [mcp.server]: mcp.config } })}\``,
    ...mcp.notes.map((note) => `  ${note}`),
  ].join("\n");
}
