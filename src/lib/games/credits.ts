import { isHosted } from "./frame-policy";
import { requiresSourceOffer } from "./labels";
import type { GameManifest, OpenSourceInfo } from "./types";

/**
 * Créditos de los builds que sirve el hub: lo que muestran /creditos y el
 * panel "Licencia y código" de cada ficha, y lo que un test exige que esté
 * completo antes de que un build alojado entre al catálogo.
 */

/** Un commit de git completo: 40 caracteres hex, sin abreviar. */
export const COMMIT_RE = /^[0-9a-f]{40}$/;

/** Los juegos cuyo build sirve el hub (local o desde el origen de juegos). */
export function hostedGames(list: GameManifest[]) {
  return list.filter(isHosted);
}

const FORGES = new Set(["github.com", "gitlab.com", "codeberg.org"]);

/**
 * El link al commit en la forja del original (GitHub, GitLab o Codeberg). En
 * otra forja no se adivina la forma de la URL: null, y se muestra el hash.
 */
export function commitUrl(upstreamUrl: string, commit: string | undefined): string | null {
  if (!commit || !COMMIT_RE.test(commit)) return null;
  try {
    const url = new URL(upstreamUrl);
    if (url.protocol !== "https:" || !FORGES.has(url.hostname)) return null;
    const [owner, repo] = url.pathname.split("/").filter(Boolean);
    if (!owner || !repo) return null;
    const sep = url.hostname === "gitlab.com" ? "/-/commit/" : "/commit/";
    return `https://${url.hostname}/${owner}/${repo.replace(/\.git$/, "")}${sep}${commit}`;
  } catch {
    return null;
  }
}

/** Los primeros 7 caracteres, como los muestra git. */
export const shortCommit = (commit: string) => commit.slice(0, 7);

const isHttps = (url: string | undefined) => Boolean(url && /^https:\/\/[^\s]+$/.test(url));
/** Un archivo servido por el hub (`/games/<id>/LICENSE.txt`) o un link https. */
const isLicenseLink = (url: string | undefined) => Boolean(url && (/^\/[^\s/][^\s]*$/.test(url) || isHttps(url)));

export type CreditsField =
  | "openSource"
  | "holder"
  | "codeLicense"
  | "licenseTextUrl"
  | "upstreamUrl"
  | "commit"
  | "assetsLicense"
  | "sourceUrl"
  | "buildScriptsUrl";

/**
 * Lo que le falta a un build alojado para estar en /creditos. Vacío: está
 * completo. Un juego que corre desde su propio sitio no necesita nada de esto.
 *
 * Reglas: titular, licencia del código con su texto completo, proyecto
 * original, commit exacto (salvo juegos propios) y licencia de los assets.
 * Si la licencia pide ofrecer el código (GPL, LGPL, AGPL, MPL): el link al
 * código exacto y a los scripts con los que se armó el build.
 */
export function creditsProblems(game: GameManifest): CreditsField[] {
  if (!isHosted(game)) return [];
  const info: OpenSourceInfo | undefined = game.openSource;
  if (!info) return ["openSource"];
  const out: CreditsField[] = [];
  if (!info.holder?.trim()) out.push("holder");
  if (!info.codeLicense?.trim()) out.push("codeLicense");
  if (!isLicenseLink(info.licenseTextUrl)) out.push("licenseTextUrl");
  if (!isHttps(info.upstreamUrl)) out.push("upstreamUrl");
  if (game.origin !== "original" && !COMMIT_RE.test(info.commit ?? "")) out.push("commit");
  if (!info.assetsLicense?.trim()) out.push("assetsLicense");
  if (requiresSourceOffer(info.codeLicense ?? "")) {
    if (!isHttps(info.sourceUrl)) out.push("sourceUrl");
    if (!isHttps(info.buildScriptsUrl)) out.push("buildScriptsUrl");
  }
  return out;
}
