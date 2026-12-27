import { Link } from "@/components/i18n/Link";
import { commitUrl, shortCommit } from "@/lib/games/credits";
import { isHosted } from "@/lib/games/frame-policy";
import type { GameManifest } from "@/lib/games/types";
import type { Dictionary } from "@/lib/i18n";

/**
 * "Licencia y código" de una ficha. Un build que sirve el hub muestra todo lo
 * que pide su licencia: titular, licencia con su texto completo, el original
 * y su commit exacto, la licencia de los assets y, si es copyleft, el código
 * exacto y los scripts del build. Un juego de otro sitio sólo dice que el hub
 * no copia su código: su licencia y su repo ya están en la Ficha. Los dos
 * terminan con el link para reportar o pedir baja.
 */
export function LicensePanel({ game, t }: { game: GameManifest; t: Dictionary }) {
  const p = t.licensePanel;
  const info = isHosted(game) ? game.openSource : undefined;
  return (
    <div className="infobox text-sm">
      {info ? (
        <>
          <p className="px-5 pb-3 pt-4 text-muted">{game.origin === "port" ? p.port : p.hosted}</p>
          <dl className="divide-y divide-line px-5">
            <Item label={p.holder}>{info.holder}</Item>
            <Item label={p.codeLicense}>
              {info.codeLicense} (<Ext href={info.licenseTextUrl}>{p.fullText}</Ext>)
              {info.codeLicenseNote && <span className="mt-0.5 block text-muted">{info.codeLicenseNote}</span>}
            </Item>
            <Item label={p.assets}>{info.assetsLicenseUrl ? <Ext href={info.assetsLicenseUrl}>{info.assetsLicense}</Ext> : info.assetsLicense}</Item>
            <Item label={p.upstream}>
              <Ext href={info.upstreamUrl}>{info.upstreamUrl.replace(/^https:\/\//, "")}</Ext>
            </Item>
            {info.commit && (
              <Item label={p.version}>
                <CommitLink upstreamUrl={info.upstreamUrl} commit={info.commit} label={p.commit} />
              </Item>
            )}
            {info.sourceUrl && (
              <Item label={p.source}>
                <Ext href={info.sourceUrl}>{p.sourceLink}</Ext>
              </Item>
            )}
            {info.buildScriptsUrl && (
              <Item label={p.buildScripts}>
                <Ext href={info.buildScriptsUrl}>{p.buildScriptsLink}</Ext>
                {info.buildScriptsRepoUrl && (
                  <span className="mt-0.5 block">
                    <Ext href={info.buildScriptsRepoUrl}>{p.buildScriptsRepoLink}</Ext>
                  </span>
                )}
              </Item>
            )}
          </dl>
        </>
      ) : (
        <p className="px-5 pb-3 pt-4 text-muted">{p.external}</p>
      )}
      <p className="flex flex-wrap gap-x-5 gap-y-1 border-t border-line px-5 py-3">
        <Link href={`/legal/takedown?juego=${encodeURIComponent(game.id)}`} className="link">
          {p.report}
        </Link>
        <Link href="/creditos" className="link">
          {p.allCredits}
        </Link>
      </p>
    </div>
  );
}

export function CommitLink({ upstreamUrl, commit, label }: { upstreamUrl: string; commit: string; label: (sha: string) => string }) {
  const href = commitUrl(upstreamUrl, commit);
  const text = label(shortCommit(commit));
  return href ? (
    <Ext href={href} title={commit}>
      {text}
    </Ext>
  ) : (
    <span title={commit} className="font-mono">
      {text}
    </span>
  );
}

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-x-4 gap-y-0.5 py-2.5 sm:grid-cols-[11rem_1fr]">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

function Ext({ href, title, children }: { href: string; title?: string; children: React.ReactNode }) {
  return (
    <a href={href} title={title} target="_blank" rel="noreferrer" className="link">
      {children}
    </a>
  );
}
