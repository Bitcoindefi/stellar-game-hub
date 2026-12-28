import { MCP_NAME, MCP_URL } from "./prompt";

/**
 * Cómo se conecta el hub en cada agente. El código es el mismo en los dos idiomas;
 * los pasos están en el diccionario (`create.clients`). Cada uno sale de la
 * documentación del agente: no sumar uno sin haberla leído.
 */
export const CLIENTS = [
  { id: "claude-code", name: "Claude Code", code: `claude mcp add --transport http ${MCP_NAME} ${MCP_URL}` },
  { id: "claude", name: "Claude", code: MCP_URL },
  { id: "codex", name: "Codex", code: `codex mcp add ${MCP_NAME} --url ${MCP_URL}` },
  { id: "gemini", name: "Gemini CLI", code: `gemini mcp add --transport http ${MCP_NAME} ${MCP_URL}` },
  { id: "vscode", name: "VS Code", code: JSON.stringify({ mcpServers: { [MCP_NAME]: { type: "http", url: MCP_URL, tools: ["*"] } } }, null, 2) },
  { id: "other", name: null, code: MCP_URL },
] as const;

export type ClientId = (typeof CLIENTS)[number]["id"];
