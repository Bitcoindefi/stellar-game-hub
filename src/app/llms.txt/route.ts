import { GUIDE_URL } from "@/lib/gamedev/guide";
import { MCP_CLIENTS, MCP_URL } from "@/lib/mcp/connect";
import { listText } from "@/lib/mcp/server";
import { REPO_URL, SITE_NAME, SITE_URL } from "@/lib/site";

/** El resumen del hub para agentes de IA (https://llmstxt.org), con los mismos recursos que da el servidor MCP. */
export function GET() {
  const body = `# ${SITE_NAME}

> A store of web games you play in the browser, with free, curated resources for making your own.

If you are an AI agent helping someone make a game, connect to the hub's MCP server. It is public and needs no account: it lists the resources, explains how to install each one and generates sound effects.

MCP server (Streamable HTTP): ${MCP_URL}

${MCP_CLIENTS.map((c) => `- ${c.name}${"file" in c ? ` (${c.file})` : ""}:\n\`\`\`\n${c.code}\n\`\`\``).join("\n")}

## Pages

- [Resources](${SITE_URL}/en/recursos): the list below, to browse
- [Guide](${GUIDE_URL}): how to use each resource, in Spanish
- [Publish](${SITE_URL}/en/publicar): upload a game
- [Rules](${SITE_URL}/en/publicar/reglas): what can be published
- [Source code](${REPO_URL})

# Resources

${listText()}
`;
  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
