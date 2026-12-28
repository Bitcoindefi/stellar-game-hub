import { directoryText } from "@/lib/agents/directory";

/** El directorio de recursos en Markdown, para los agentes que leen páginas en vez de conectarse por MCP. */
export function GET() {
  return new Response(directoryText(), { headers: { "Content-Type": "text/markdown; charset=utf-8", "Cache-Control": "public, max-age=300, s-maxage=3600" } });
}
