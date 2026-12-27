import { describe, expect, it, vi } from "vitest";
import {
  addToTally,
  blockedKind,
  createCspReportState,
  createLimiter,
  CSP_REPORT_GROUP,
  CSP_REPORT_PATH,
  directiveOf,
  emptyTally,
  FLUSH_EVERY,
  handleCspReport,
  MAX_KEYS,
  MAX_REPORT_BYTES,
  MAX_REPORTS_PER_REQUEST,
  parseCspReports,
  WINDOW_MS,
} from "@/lib/csp-report";
import { hubCsp, securityHeaderRules } from "@/lib/security-headers";

const URL_BASE = "https://stellargame.vercel.app";

function post(body: unknown, type = "application/csp-report", raw?: string) {
  return new Request(`${URL_BASE}${CSP_REPORT_PATH}`, {
    method: "POST",
    headers: { "content-type": type },
    body: raw ?? JSON.stringify(body),
  });
}

const legacy = (directive: string, blocked: string) => ({
  "csp-report": {
    "document-uri": "https://stellargame.vercel.app/es/perfil?token=secreto",
    referrer: "https://otro.example.com/",
    "effective-directive": directive,
    "violated-directive": directive,
    "blocked-uri": blocked,
    "source-file": "https://stellargame.vercel.app/_next/static/chunk.js",
  },
});

describe("avisos de la CSP: qué se cuenta", () => {
  it("de lo bloqueado sólo queda el host, una palabra de la CSP o el esquema", () => {
    expect(blockedKind("https://cdn.example.com/a/b.js?user=ana@example.com#x")).toBe("https://cdn.example.com");
    expect(blockedKind("wss://relay.example.com:8443/socket")).toBe("wss://relay.example.com");
    expect(blockedKind("inline")).toBe("inline");
    expect(blockedKind("eval")).toBe("eval");
    expect(blockedKind("data:image/png;base64,AAAA")).toBe("data");
    expect(blockedKind("blob:https://stellargame.vercel.app/1234-5678")).toBe("blob");
    expect(blockedKind("chrome-extension://abcdefghijklmnop/script.js")).toBe("chrome-extension");
    expect(blockedKind("http://192.168.1.20:3000/x")).toBe("http://ip");
    expect(blockedKind("http://[::1]/x")).toBe("http://ip");
    expect(blockedKind("http://localhost:3000/x")).toBe("http://localhost");
    expect(blockedKind("")).toBe("unknown");
    expect(blockedKind(42)).toBe("unknown");
    expect(blockedKind("no es una url")).toBe("other");
  });

  it("la directiva es una palabra corta; cualquier otra cosa, unknown", () => {
    expect(directiveOf("script-src-elem")).toBe("script-src-elem");
    expect(directiveOf("img-src 'self' https:")).toBe("img-src");
    expect(directiveOf("<script>")).toBe("unknown");
    expect(directiveOf(undefined)).toBe("unknown");
  });

  it("lee report-uri y report-to y descarta lo que no encaja", () => {
    expect(parseCspReports(legacy("frame-src", "https://juego.example.com/x"))).toEqual([
      { directive: "frame-src", blocked: "https://juego.example.com" },
    ]);
    const batch = [
      { type: "csp-violation", url: "https://stellargame.vercel.app/es", body: { effectiveDirective: "connect-src", blockedURL: "https://api.example.com/v1?k=1" } },
      { type: "deprecation", body: { id: "x" } },
      null,
      "texto",
    ];
    expect(parseCspReports(batch)).toEqual([{ directive: "connect-src", blocked: "https://api.example.com" }]);
    expect(parseCspReports({ otra: "cosa" })).toEqual([]);
    expect(parseCspReports(null)).toEqual([]);
    const many = Array.from({ length: 50 }, () => batch[0]);
    expect(parseCspReports(many)).toHaveLength(MAX_REPORTS_PER_REQUEST);
  });

  it("cuenta por directiva y host, con un tope de combinaciones distintas", () => {
    const tally = emptyTally(0);
    addToTally(tally, [
      { directive: "img-src", blocked: "https://a.example.com" },
      { directive: "img-src", blocked: "https://a.example.com" },
    ]);
    expect(tally.counts.get("img-src https://a.example.com")).toBe(2);
    for (let i = 0; i < MAX_KEYS * 2; i++) addToTally(tally, [{ directive: "img-src", blocked: `https://h${i}.example.com` }]);
    expect(tally.counts.size).toBeLessThanOrEqual(MAX_KEYS + 1);
    expect(tally.counts.get("other")).toBeGreaterThan(0);
    expect(tally.total).toBe(2 + MAX_KEYS * 2);
  });

  it("el límite es por instancia y por ventana fija", () => {
    const allow = createLimiter(3, 1000);
    expect([allow(0), allow(10), allow(20), allow(30)]).toEqual([true, true, true, false]);
    expect(allow(1000)).toBe(true);
  });
});

describe("POST /api/csp-report", () => {
  it("responde 204 y el log lleva sólo conteos, sin URLs completas ni la página", async () => {
    const lines: string[] = [];
    let now = 0;
    const state = createCspReportState({ log: (l) => lines.push(l), now: () => now });
    const res = await handleCspReport(post(legacy("script-src-elem", "https://cdn.example.com/x.js?id=7")), state);
    expect(res.status).toBe(204);
    expect(await res.text()).toBe("");
    expect(lines).toEqual([]);

    now = WINDOW_MS + 1;
    await handleCspReport(post(legacy("script-src-elem", "inline")), state);
    expect(lines).toHaveLength(1);
    const line = JSON.parse(lines[0]);
    expect(line.total).toBe(2);
    expect(line.counts).toEqual({ "script-src-elem https://cdn.example.com": 1, "script-src-elem inline": 1 });
    for (const secret of ["token", "secreto", "perfil", "otro.example.com", "x.js", "id=7", "_next"]) expect(lines[0]).not.toContain(secret);
    expect(state.tally.total).toBe(0);
  });

  it("escribe el log al juntar FLUSH_EVERY avisos aunque no pase el minuto", async () => {
    const log = vi.fn();
    const state = createCspReportState({ log, now: () => 5, limiter: () => true });
    const batch = Array.from({ length: MAX_REPORTS_PER_REQUEST }, () => ({ type: "csp-violation", body: { effectiveDirective: "img-src", blockedURL: "data:x" } }));
    for (let i = 0; i < FLUSH_EVERY / MAX_REPORTS_PER_REQUEST; i++) await handleCspReport(post(batch, "application/reports+json"), state);
    expect(log).toHaveBeenCalledTimes(1);
    expect(JSON.parse(log.mock.calls[0][0]).counts).toEqual({ "img-src data": FLUSH_EVERY });
  });

  it("rechaza lo que no es un aviso: tipo, tamaño, JSON roto y exceso de pedidos", async () => {
    const state = createCspReportState({ log: () => {}, now: () => 0 });
    expect((await handleCspReport(post({}, "text/plain"), state)).status).toBe(415);
    expect((await handleCspReport(post(null, "application/csp-report", "x".repeat(MAX_REPORT_BYTES + 1)), state)).status).toBe(413);
    expect((await handleCspReport(post(null, "application/csp-report", "{no es json"), state)).status).toBe(400);

    const limited = createCspReportState({ log: () => {}, now: () => 0, limiter: createLimiter(1, WINDOW_MS) });
    expect((await handleCspReport(post(legacy("img-src", "data:x")), limited)).status).toBe(204);
    const over = await handleCspReport(post(legacy("img-src", "data:x")), limited);
    expect(over.status).toBe(429);
    expect(limited.tally.total).toBe(1);
  });
});

describe("la CSP del hub manda sus avisos al endpoint", () => {
  it("lleva report-uri y report-to, y las páginas declaran el endpoint en Reporting-Endpoints", () => {
    const csp = hubCsp([]);
    expect(csp).toContain(`report-uri ${CSP_REPORT_PATH}`);
    expect(csp).toContain(`report-to ${CSP_REPORT_GROUP}`);
    const pages = securityHeaderRules().find((r) => r.source === "/((?!games/|community/|sdk/).*)")!;
    expect(pages.headers).toContainEqual({ key: "Reporting-Endpoints", value: `${CSP_REPORT_GROUP}="${CSP_REPORT_PATH}"` });
    // Los builds alojados no mandan avisos: su origen de juegos no tiene la API.
    const builds = securityHeaderRules().find((r) => r.source === "/games/:path*")!;
    expect(builds.headers.map((h) => h.value).join(" ")).not.toContain(CSP_REPORT_PATH);
  });
});
