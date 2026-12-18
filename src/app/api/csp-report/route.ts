import { createCspReportState, handleCspReport } from "@/lib/csp-report";

/**
 * POST /api/csp-report: los avisos de la CSP en Report-Only (report-uri y
 * report-to). No guarda nada: cuenta directiva y host en memoria y escribe
 * los conteos en el log. Ver src/lib/csp-report.ts.
 */
const state = createCspReportState();

export async function POST(request: Request) {
  return handleCspReport(request, state);
}
