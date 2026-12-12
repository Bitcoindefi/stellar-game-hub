/**
 * true si los headers de una respuesta prohíben abrir el sitio en un iframe
 * del hub (X-Frame-Options o CSP frame-ancestors). Las claves de `headers`
 * van en minúsculas.
 */
export function frameBlocked(headers: Record<string, string>) {
  const xfo = (headers["x-frame-options"] ?? "").toLowerCase();
  if (xfo.includes("deny") || xfo.includes("sameorigin")) return true;
  const fa = /frame-ancestors([^;]*)/i.exec(headers["content-security-policy"] ?? "")?.[1]?.trim();
  if (!fa) return false;
  return !fa.split(/\s+/).some((s) => s === "*" || s === "https:" || s.includes("stellargame.vercel.app"));
}
