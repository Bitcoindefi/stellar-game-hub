import { pathToRegexp } from "next/dist/compiled/path-to-regexp";
import { describe, expect, it } from "vitest";
import { ANALYTICS_SRC, measures, visitToSend } from "@/lib/analytics";
import { hubCsp } from "@/lib/security-headers";
import { SITE_URL } from "@/lib/site";
import { config as proxyConfig } from "@/proxy";

describe("contar qué juegos se abren", () => {
  const visit = (path: string) => ({ type: "pageview", url: `${SITE_URL}${path}` });

  it("manda la página del juego y nunca lo que sigue a ? o #", () => {
    expect(visitToSend(visit("/es/play/2048"), {})).toEqual(visit("/es/play/2048"));
    expect(visitToSend(visit("/es/explorar?q=algo+privado"), {})).toEqual(visit("/es/explorar"));
    expect(visitToSend(visit("/en/desafio/ver#codigo"), {})).toEqual(visit("/en/desafio/ver"));
  });

  it("no cuenta a quien pide que no lo sigan", () => {
    expect(visitToSend(visit("/es/play/2048"), { globalPrivacyControl: true })).toBeNull();
    expect(visitToSend(visit("/es/play/2048"), { doNotTrack: "1" })).toBeNull();
  });

  it("sólo mide en el sitio publicado", () => {
    expect(measures(new URL(SITE_URL).hostname)).toBe(true);
    for (const host of ["localhost", "stellargame-git-rama.vercel.app", "sgh-juegos.vercel.app"]) expect(measures(host)).toBe(false);
  });

  it("el script y los avisos salen del mismo sitio, sin pasar por la redirección de idioma", () => {
    const pages = pathToRegexp(proxyConfig.matcher[0]);
    for (const path of [ANALYTICS_SRC, "/_vercel/insights/view"]) expect(pages.test(path), path).toBe(false);
    expect(pages.test("/play/2048")).toBe(true);
    expect(hubCsp([])).toMatch(/script-src 'self'/);
    expect(hubCsp([])).toMatch(/connect-src 'self'/);
  });
});
