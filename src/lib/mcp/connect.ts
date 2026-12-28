import { SITE_URL } from "@/lib/site";

/** La dirección del servidor MCP del hub y cómo la suma cada agente. La usan la página de recursos y llms.txt. */
export const MCP_PATH = "/api/mcp";
export const MCP_URL = `${SITE_URL}${MCP_PATH}`;
export const MCP_NAME = "stellar-game-hub";

export const MCP_CLIENTS = [
  { id: "claude", name: "Claude Code", code: `claude mcp add --transport http ${MCP_NAME} ${MCP_URL}` },
  { id: "codex", name: "Codex", code: `codex mcp add ${MCP_NAME} --url ${MCP_URL}` },
  { id: "cursor", name: "Cursor", file: ".cursor/mcp.json", code: JSON.stringify({ mcpServers: { [MCP_NAME]: { url: MCP_URL } } }, null, 2) },
] as const;
