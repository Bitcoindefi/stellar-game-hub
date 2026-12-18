/**
 * Avisos de la CSP en modo Report-Only (ver security-headers.ts).
 *
 * El navegador manda un aviso por cada cosa que la CSP bloquearía: con
 * `report-uri` (Safari, Firefox) en formato `application/csp-report`, y con
 * `report-to` (Chrome, Edge) en lotes `application/reports+json`. Llegan a
 * POST /api/csp-report, en el mismo origen del hub.
 *
 * Qué se guarda: nada. De cada aviso sólo se mira la directiva y de qué tipo
 * es lo bloqueado (un host, "inline", "eval", un esquema como "data"), sin
 * rutas, query, IP, user agent ni la página donde pasó. Se cuentan en memoria
 * y se escribe una línea con los conteos en el log de la función al juntar
 * 100 avisos, o con el primer aviso que llega pasado un minuto de la línea
 * anterior. No hay base de datos ni Blob: si la instancia se apaga antes, esos
 * conteos se pierden, y está bien (sólo sirven para ver qué ajustar).
 *
 * Límites: 16 KB por pedido, 20 avisos por pedido y 120 pedidos por minuto
 * por instancia (sin mirar quién los manda: no se guarda ninguna IP). Lo que
 * pasa del límite recibe 429 y no se cuenta.
 */

export const CSP_REPORT_PATH = "/api/csp-report";
/** El nombre del endpoint para `report-to` y `Reporting-Endpoints`. */
export const CSP_REPORT_GROUP = "csp";

export const MAX_REPORT_BYTES = 16 * 1024;
export const MAX_REPORTS_PER_REQUEST = 20;
export const MAX_REQUESTS_PER_WINDOW = 120;
export const WINDOW_MS = 60_000;
/** Cada cuántos avisos se escribe el log, aunque no haya pasado el minuto. */
export const FLUSH_EVERY = 100;
/** Cuántas combinaciones distintas se cuentan por ventana; el resto va a "other". */
export const MAX_KEYS = 50;

const ACCEPTED_TYPES = ["application/csp-report", "application/reports+json", "application/json"];
const KEYWORDS = new Set(["inline", "eval", "wasm-eval", "self", "trusted-types-policy", "trusted-types-sink"]);
const DIRECTIVE_RE = /^[a-z][a-z-]{0,39}$/;
const IPV4_RE = /^\d{1,3}(\.\d{1,3}){3}$/;

/** La directiva de un aviso ("script-src-elem"), o "unknown". */
export function directiveOf(raw: unknown): string {
  if (typeof raw !== "string") return "unknown";
  const first = raw.trim().toLowerCase().split(/\s+/)[0] ?? "";
  return DIRECTIVE_RE.test(first) ? first : "unknown";
}

/**
 * De qué es lo bloqueado, sin datos de nadie: el host de una URL http(s) o
 * ws(s) (sin ruta, query ni puerto), una palabra de la CSP ("inline",
 * "eval"), o sólo el esquema de cualquier otra URL ("data", "blob",
 * "chrome-extension", sin el id de la extensión). Una IP o localhost queda
 * como "ip" o "localhost".
 */
export function blockedKind(raw: unknown): string {
  if (typeof raw !== "string" || raw.trim() === "") return "unknown";
  const value = raw.trim().toLowerCase();
  if (KEYWORDS.has(value)) return value;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return "other";
  }
  const scheme = url.protocol.replace(/:$/, "");
  if (!["http", "https", "ws", "wss"].includes(scheme)) return /^[a-z][a-z0-9+.-]{0,30}$/.test(scheme) ? scheme : "other";
  const host = url.hostname;
  if (host === "localhost" || host.endsWith(".localhost")) return `${scheme}://localhost`;
  if (IPV4_RE.test(host) || host.startsWith("[")) return `${scheme}://ip`;
  return `${scheme}://${host}`;
}

export type CspViolation = { directive: string; blocked: string };

/**
 * Los avisos de un cuerpo ya parseado, en cualquiera de los dos formatos.
 * Lo que no encaja se descarta; nunca más de MAX_REPORTS_PER_REQUEST.
 */
export function parseCspReports(body: unknown): CspViolation[] {
  const out: CspViolation[] = [];
  const push = (directive: unknown, blocked: unknown) => {
    if (out.length < MAX_REPORTS_PER_REQUEST) out.push({ directive: directiveOf(directive), blocked: blockedKind(blocked) });
  };
  if (Array.isArray(body)) {
    // report-to: [{ type: "csp-violation", body: { effectiveDirective, blockedURL } }]
    for (const item of body) {
      if (!item || typeof item !== "object") continue;
      const report = item as { type?: unknown; body?: unknown };
      if (report.type !== "csp-violation" || !report.body || typeof report.body !== "object") continue;
      const b = report.body as Record<string, unknown>;
      push(b.effectiveDirective ?? b.violatedDirective, b.blockedURL ?? b.blockedURI);
    }
  } else if (body && typeof body === "object" && "csp-report" in body) {
    // report-uri: { "csp-report": { "effective-directive", "blocked-uri" } }
    const r = (body as { "csp-report": unknown })["csp-report"];
    if (r && typeof r === "object") {
      const b = r as Record<string, unknown>;
      push(b["effective-directive"] ?? b["violated-directive"], b["blocked-uri"]);
    }
  }
  return out;
}

/** Un límite de pedidos por ventana fija, para toda la instancia. */
export function createLimiter(max = MAX_REQUESTS_PER_WINDOW, windowMs = WINDOW_MS) {
  let start = 0;
  let used = 0;
  return (now: number): boolean => {
    if (now - start >= windowMs) {
      start = now;
      used = 0;
    }
    if (used >= max) return false;
    used += 1;
    return true;
  };
}

/** Los conteos de una ventana: "directiva blocked" -> cantidad. */
export type CspTally = { counts: Map<string, number>; total: number; since: number };

export const emptyTally = (now: number): CspTally => ({ counts: new Map(), total: 0, since: now });

export function addToTally(tally: CspTally, violations: CspViolation[]) {
  for (const v of violations) {
    const key = `${v.directive} ${v.blocked}`;
    const k = tally.counts.has(key) || tally.counts.size < MAX_KEYS ? key : "other";
    tally.counts.set(k, (tally.counts.get(k) ?? 0) + 1);
    tally.total += 1;
  }
}

/** Si toca escribir el log: pasó la ventana o se juntaron FLUSH_EVERY avisos. */
export function shouldFlush(tally: CspTally, now: number): boolean {
  return tally.total > 0 && (tally.total >= FLUSH_EVERY || now - tally.since >= WINDOW_MS);
}

/** La línea del log: sólo conteos, de mayor a menor. */
export function tallyLine(tally: CspTally, now: number): string {
  const counts = Object.fromEntries([...tally.counts].sort((a, b) => b[1] - a[1]));
  return JSON.stringify({ csp: "report-only", seconds: Math.round((now - tally.since) / 1000), total: tally.total, counts });
}

export type CspReportState = {
  limiter: (now: number) => boolean;
  tally: CspTally;
  log: (line: string) => void;
  now: () => number;
};

export function createCspReportState(over: Partial<CspReportState> = {}): CspReportState {
  const now = over.now ?? Date.now;
  return {
    limiter: createLimiter(),
    tally: emptyTally(now()),
    log: (line) => console.info(`[csp-report] ${line}`),
    now,
    ...over,
  };
}

const NO_STORE = { "Cache-Control": "no-store" };

/** POST /api/csp-report. Siempre sin cuerpo en la respuesta. */
export async function handleCspReport(request: Request, state: CspReportState): Promise<Response> {
  const now = state.now();
  if (!state.limiter(now)) return new Response(null, { status: 429, headers: { ...NO_STORE, "Retry-After": "60" } });

  const type = (request.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (!ACCEPTED_TYPES.includes(type)) return new Response(null, { status: 415, headers: NO_STORE });
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > MAX_REPORT_BYTES) return new Response(null, { status: 413, headers: NO_STORE });

  const text = await request.text().catch(() => "");
  if (text.length > MAX_REPORT_BYTES) return new Response(null, { status: 413, headers: NO_STORE });
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return new Response(null, { status: 400, headers: NO_STORE });
  }

  addToTally(state.tally, parseCspReports(body));
  if (shouldFlush(state.tally, now)) {
    state.log(tallyLine(state.tally, now));
    state.tally = emptyTally(now);
  }
  return new Response(null, { status: 204, headers: NO_STORE });
}
