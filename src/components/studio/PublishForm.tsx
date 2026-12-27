"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { ConnectButton } from "@/components/auth/ConnectButton";
import { useLang, useT } from "@/components/i18n/I18nProvider";
import { Link } from "@/components/i18n/Link";
import { genreLabel } from "@/lib/games/i18n";
import { LOCALES, localePath, type Locale } from "@/lib/i18n/config";
import { shortAddress } from "@/lib/stellar/config";
import { FAKE_STUDIO, getStudio } from "@/lib/stellar/studio";
import { loadStatus, newKey, previewPath, publishGame, savedKeys, studioErrorCode, type SendStep, type Signed } from "@/lib/studio/client";
import { composeListing, draftFrom, draftManifest, emptyDraft, type Draft } from "@/lib/studio/draft";
import { isSlug } from "@/lib/studio/listing-slug";
import { LICENSES, PLAYERS, slugFrom, STUDIO_GENRES, TEXT_LIMITS, type ListingField, type ListingText } from "@/lib/studio/listing";
import { sha256 } from "@/lib/studio/pack";
import type { Prepared } from "@/lib/studio/prepare";
import type { GameStatus } from "@/lib/studio/service";
import { DropZone } from "./DropZone";
import { Choice, SelectField, TextField } from "./fields";
import { MediaPicker, type Images, type Video } from "./MediaPicker";
import { StorePreview } from "./StorePreview";
import { StudioOff } from "./StudioOff";

/**
 * Publicar un juego: el archivo, la ficha, las reglas y una sola firma. Todo lo
 * que se lee y se achica pasa en el navegador; recién se sube después de firmar.
 * Con `?juego=<nombre>` es una versión nueva de uno que ya mandó.
 */
export function PublishForm() {
  const updating = useSearchParams().get("juego");
  const slug = isSlug(updating) ? updating : null;
  return <Form key={slug ?? "nuevo"} updating={slug} />;
}

type Sending = { step: SendStep; progress: number } | null;

function Form({ updating }: { updating: string | null }) {
  const dict = useT();
  const t = dict.studio.publish;
  const lang = useLang();
  const { session, ready } = useAuth();
  const address = session?.address ?? null;
  const [build, setBuild] = useState<Prepared | null>(null);
  const [draft, setDraft] = useState<Draft>(() => emptyDraft(lang));
  const [images, setImages] = useState<Images>([]);
  const [video, setVideo] = useState<Video>(null);
  /** El nombre de la dirección sigue al título hasta que el autor la cambia a mano. */
  const [ownSlug, setOwnSlug] = useState(updating !== null);
  const [slugTaken, setSlugTaken] = useState(false);
  /** null mientras se averigua: el formulario no aparece para desaparecer enseguida. */
  const [open, setOpen] = useState<boolean | null>(null);
  const [tried, setTried] = useState(false);
  const [sending, setSending] = useState<Sending>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ status: GameStatus; secret: string } | null>(null);
  // La clave del enlace privado: una por formulario, así reintentar no pide firmar de nuevo.
  const secret = useRef<{ key: string; hash: string } | null>(null);
  const signed = useRef<Signed | null>(null);

  const set = useCallback(<K extends keyof Draft>(field: K, value: Draft[K]) => setDraft((d) => ({ ...d, [field]: value })), []);
  const setText = (code: Locale, field: keyof ListingText, value: string) => setDraft((d) => ({ ...d, text: { ...d.text, [code]: { ...d.text[code], [field]: value } } }));

  // Si está en pausa se dice antes de que escriba nada. Y una versión nueva
  // arranca con la ficha anterior, una sola vez: después manda lo que escriba.
  const filled = useRef(false);
  useEffect(() => {
    if (!ready || filled.current) return;
    let cancelled = false;
    const keys = savedKeys();
    loadStatus(updating ? address : null, updating && keys[updating] ? { [updating]: keys[updating] } : {})
      .then(async ({ open: isOpen, games }) => {
        if (cancelled) return;
        setOpen(isOpen);
        const previous = games.find((g) => g.slug === updating)?.draft;
        if (!previous) return;
        filled.current = true;
        setDraft(draftFrom(previous.listing));
        // Las imágenes ya están preparadas: se bajan tal cual, no se vuelven a comprimir.
        const load = async <T extends string>(url: string, media: { sha256: string; bytes: number; type: T }) => {
          const bytes = new Uint8Array(await (await fetch(url)).arrayBuffer());
          if ((await sha256(bytes)) !== media.sha256) throw new Error("la imagen no es la firmada");
          return { bytes, media, url };
        };
        const kept = await Promise.all(previous.listing.images.map((m, i) => load(previous.images[i], m)));
        const clip = previous.listing.video && previous.video ? await load(previous.video, previous.listing.video) : null;
        if (cancelled) return;
        setImages(kept);
        setVideo(clip);
      })
      .catch((e) => {
        console.info(e);
        // No se pudo preguntar: que pueda completar la ficha. Si sigue cerrado, se entera al mandar.
        if (!cancelled) setOpen((now) => now ?? true);
      });
    return () => {
      cancelled = true;
    };
  }, [updating, ready, address]);

  const checkSlug = async () => {
    if (updating || !isSlug(draft.slug)) return;
    const release = await (await getStudio())?.release(draft.slug).catch(() => null);
    setSlugTaken(Boolean(release && release.author !== address));
  };

  const media = useMemo(() => ({ images: images.map((i) => i.media), video: video?.media ?? null }), [images, video]);
  const missing = useMemo<ListingField[]>(() => [...(build ? [] : ["file" as const]), ...composeListing(draft, media, "").missing], [build, draft, media]);
  const cover = images[0]?.url ?? null;
  const game = useMemo(() => draftManifest(draft, cover, { title: t.previewEmpty, tagline: t.previewTagline }), [draft, cover, t]);
  /** El aviso de un campo recién aparece cuando el autor ya quiso mandar, o si escribió algo que no sirve. */
  const flag = (field: ListingField) => (tried && missing.includes(field) ? `${t.missing} ${t.fields[field]}` : null);

  const send = async () => {
    setTried(true);
    if (missing.length > 0 || slugTaken || !build || !session || sending) return;
    setError(null);
    setSending({ step: "packing", progress: 0 });
    // Algunas wallets firman en un cuadro de la página: que se vea.
    try {
      if (!secret.current) {
        const key = newKey();
        secret.current = { key, hash: await sha256(key) };
      }
      const { listing } = composeListing(draft, media, secret.current.hash);
      if (!listing) return;
      const status = await publishGame(
        { listing, key: secret.current.key, files: build.files, media: [...images, ...(video ? [video] : [])].map((m) => m.bytes), signer: session, signed: signed.current },
        {
          step: (step) => setSending({ step, progress: 0 }),
          progress: (progress) => setSending({ step: "uploading", progress }),
          signed: (value) => {
            signed.current = value;
          },
        },
      );
      setDone({ status, secret: secret.current.key });
      window.scrollTo({ top: 0 });
    } catch (e) {
      const code = studioErrorCode(e);
      if (code === "name_taken") setSlugTaken(true);
      setError(dict.studio.errors[code] ?? dict.studio.errors.network);
    } finally {
      setSending(null);
    }
  };

  if (done) return <Done {...done} title={draft.title} />;
  if (!open) {
    return (
      <>
        <h1 className="sr-only">{t.title}</h1>
        <p className="mt-2 max-w-[62ch] text-[1.0625rem] text-muted">{t.lead}</p>
        {open === false ? <StudioOff t={dict} paused /> : <div aria-hidden="true" className="ventana mt-8 h-52 max-w-[52rem] bg-hueco" />}
      </>
    );
  }

  const slugError = slugTaken ? t.slugTaken : draft.slug && !isSlug(draft.slug) ? t.slugBad : flag("slug");
  return (
    <>
      {/* El título grande es la pestaña; una versión nueva dice además de qué juego. */}
      <h1 className={updating ? "title mt-2 text-[2rem]" : "sr-only"}>{updating ? t.updateTitle(draft.title || updating) : t.title}</h1>
      <p className="mt-2 max-w-[62ch] text-[1.0625rem] text-muted">{updating ? t.updateLead : t.lead}</p>

      <div className="mt-8 grid gap-x-10 gap-y-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-12">
          <Step number={1} title={t.fileTitle}>
            <DropZone value={build} onChange={setBuild} />
          </Step>

          <Step number={2} title={t.listingTitle} lead={t.listingLead}>
            <div className="space-y-6">
              <TextField
                label={t.gameTitle}
                value={draft.title}
                max={TEXT_LIMITS.title}
                error={flag("title")}
                onChange={(title) => setDraft((d) => ({ ...d, title, ...(ownSlug ? {} : { slug: slugFrom(title) }) }))}
                onBlur={checkSlug}
              />
              <TextField
                label={t.slug}
                prefix="stellargame.vercel.app/games/c-"
                value={draft.slug}
                max={40}
                hint={t.slugHint}
                error={slugError}
                disabled={updating !== null}
                onChange={(value) => {
                  setOwnSlug(true);
                  setSlugTaken(false);
                  set("slug", value.toLowerCase().replace(/[^a-z0-9-]+/g, "-"));
                }}
                onBlur={checkSlug}
              />
              <MediaPicker images={images} video={video} onImages={setImages} onVideo={setVideo} />
              <LangChoice value={draft.langs} onChange={(langs) => set("langs", langs)} />
              {draft.langs.map((code) => (
                <fieldset key={code} className="space-y-6 rounded-(--radius-panel) bg-surface p-4 sm:p-5">
                  {draft.langs.length > 1 && <legend className="heading mb-4 text-base">{t.langName[code]}</legend>}
                  <TextField label={t.tagline} hint={t.taglineHint} value={draft.text[code].tagline} max={TEXT_LIMITS.tagline} error={flag("tagline")} onChange={(v) => setText(code, "tagline", v)} />
                  <TextField label={t.description} value={draft.text[code].description} max={TEXT_LIMITS.description} rows={6} error={flag("description")} onChange={(v) => setText(code, "description", v)} />
                  <TextField label={t.controls} hint={t.controlsHint} value={draft.text[code].controls} max={TEXT_LIMITS.controls} rows={2} error={flag("controls")} onChange={(v) => setText(code, "controls", v)} />
                </fieldset>
              ))}
              <Choice label={t.genres} hint={t.genresHint} max={3} value={draft.genres} onChange={(genres) => set("genres", genres)} options={STUDIO_GENRES.map((g) => ({ value: g, label: genreLabel(g, lang) }))} />
              <Choice label={t.players} value={[draft.players]} onChange={([v]) => set("players", v)} options={PLAYERS.map((v) => ({ value: v, label: t.playersOptions[v] }))} />
              <div className="grid gap-6 sm:grid-cols-2">
                <Choice label={t.orientation} value={[draft.orientation]} onChange={([v]) => set("orientation", v)} options={(["any", "landscape", "portrait"] as const).map((v) => ({ value: v, label: t.orientationOptions[v] }))} />
                <Choice label={t.touch} value={[draft.touch]} onChange={([v]) => set("touch", v)} options={(["yes", "partial", "no"] as const).map((v) => ({ value: v, label: t.touchOptions[v] }))} />
              </div>
              <div className="grid gap-6 sm:grid-cols-2">
                <TextField label={t.author} hint={t.authorHint} value={draft.author} max={TEXT_LIMITS.author} error={flag("author")} onChange={(v) => set("author", v)} />
                <TextField label={t.authorUrl} type="url" value={draft.authorUrl} max={TEXT_LIMITS.url} error={flag("authorUrl")} onChange={(v) => set("authorUrl", v)} />
                <SelectField label={t.license} value={draft.license} onChange={(v) => set("license", v as Draft["license"])} options={LICENSES.map((v) => ({ value: v, label: t.licenseOptions[v] ?? v }))} />
                <TextField label={t.repoUrl} type="url" value={draft.repoUrl} max={TEXT_LIMITS.url} error={flag("repoUrl")} onChange={(v) => set("repoUrl", v)} />
              </div>
              <TextField label={t.credits} hint={t.creditsHint} value={draft.credits} max={TEXT_LIMITS.credits} rows={3} onChange={(v) => set("credits", v)} />
              {/* En pantallas anchas va al costado, y acompaña mientras se escribe. */}
              <div className="lg:hidden">
                <StorePreview game={game} />
              </div>
            </div>
          </Step>

          <Step number={3} title={t.rulesTitle}>
            <ul className="list-disc space-y-1.5 pl-5">
              {t.rulesItems.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <p className="mt-3 text-sm">
              <Link href="/publicar/reglas" target="_blank" className="link">
                {t.rulesFull}
              </Link>
            </p>
            <label className="mt-5 flex items-start gap-3">
              <input type="checkbox" checked={draft.accepted} onChange={(e) => set("accepted", e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-current" />
              <span>{t.rulesAccept}</span>
            </label>
          </Step>

          <Step number={4} title={t.sendTitle}>
            {!session ? (
              <>
                <p className="mb-4 max-w-[60ch] text-muted">{t.needAccount}</p>
                <ConnectButton primary />
              </>
            ) : (
              <>
                <p className="max-w-[60ch] text-muted">
                  {FAKE_STUDIO ? t.simExplain : t.signExplain} {session.kind === "passkey" ? t.signExplainPasskey : ""}
                </p>
                <p className="mt-3 text-sm">
                  <span className="text-muted">{t.signedBy}</span> <span className="score">{shortAddress(session.address, 6)}</span>
                </p>
                {sending ? (
                  <Progress {...sending} />
                ) : (
                  <button type="button" onClick={send} className="btn btn-primary btn-lg mt-5">
                    {FAKE_STUDIO ? t.simSend : t.send}
                  </button>
                )}
              </>
            )}
            {tried && missing.length > 0 && (
              <p role="alert" className="mt-4 text-sm">
                {t.missing} {missing.map((field) => t.fields[field]).join(", ")}.
              </p>
            )}
            {error && (
              <p role="alert" className="mt-4 max-w-[60ch] rounded-(--radius-control) border border-danger px-3 py-2.5 text-sm">
                {error}
              </p>
            )}
          </Step>
        </div>

        <div className="hidden lg:block">
          <div className="sticky top-20">
            <StorePreview game={game} />
          </div>
        </div>
      </div>
    </>
  );
}

function Step({ number, title, lead, children }: { number: number; title: string; lead?: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={`paso-${number}`}>
      <h2 id={`paso-${number}`} className="heading flex items-center gap-3.5 text-2xl">
        <span className="cifra grid h-9 w-9 shrink-0 place-items-center rounded-full bg-on pt-px text-base text-on-ink">{number}</span>
        {title}
      </h2>
      {lead && <p className="mt-1 text-muted">{lead}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

/** Uno o los dos idiomas: siempre queda al menos uno. */
function LangChoice({ value, onChange }: { value: Locale[]; onChange: (value: Locale[]) => void }) {
  const t = useT().studio.publish;
  return (
    <div role="group" aria-label={t.langs}>
      <p className="field-label">{t.langs}</p>
      <div className="flex flex-wrap gap-2">
        {LOCALES.map((code) => {
          const on = value.includes(code);
          return (
            <button key={code} type="button" aria-pressed={on} onClick={() => onChange(on ? (value.length > 1 ? value.filter((v) => v !== code) : value) : [...value, code])} className="tag">
              {t.langName[code]}
            </button>
          );
        })}
      </div>
      <p className="mt-1.5 text-[0.8125rem] text-muted">{t.langHint}</p>
    </div>
  );
}

const STEPS: SendStep[] = ["packing", "signing", "confirming", "uploading", "checking"];

function Progress({ step, progress }: { step: SendStep; progress: number }) {
  const t = useT().studio.publish;
  const at = STEPS.indexOf(step);
  return (
    <div className="mt-5" role="status">
      <ol className="space-y-2">
        {STEPS.map((s, i) => (
          <li key={s} aria-current={i === at ? "step" : undefined} className={`flex items-center gap-3 ${i === at ? "font-medium" : "text-muted"}`}>
            <span aria-hidden="true" className={`h-2 w-2 rounded-full ${i < at ? "bg-ok" : i === at ? "bg-text" : "bg-surface-3"}`} />
            {(FAKE_STUDIO && t.simSteps[s]) || t.steps[s]}
            {s === "uploading" && i === at && <span className="score text-sm">{Math.round(progress * 100)}%</span>}
          </li>
        ))}
      </ol>
      <p className="mt-3 text-sm text-muted">{t.keepOpen}</p>
    </div>
  );
}

function Done({ status, secret, title }: { status: GameStatus; secret: string; title: string }) {
  const dict = useT();
  const t = dict.studio.publish;
  const lang = useLang();
  const [copied, setCopied] = useState(false);
  const { candidate, slug } = status;
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);

  if (candidate?.state === "failed") {
    const [code, ...detail] = (candidate.reason ?? "").split(": ");
    return (
      <section className="max-w-[44rem]">
        <h1 ref={heading} tabIndex={-1} className="title text-[2rem] outline-none">
          {t.failedTitle}
        </h1>
        <p className="mt-3">{(dict.studio.problems[code] ?? dict.studio.problems.hash_mismatch)(detail.join(": "))}</p>
        <Link href={`/publicar?juego=${slug}`} className="btn btn-primary mt-5">
          {dict.studio.retry}
        </Link>
      </section>
    );
  }
  const href = previewPath(slug, secret);
  const full = `${window.location.origin}${localePath(lang, href)}`;
  return (
    <section className="max-w-[44rem]">
      <h1 ref={heading} tabIndex={-1} className="title text-[2rem] outline-none">
        {t.doneTitle}
      </h1>
      <p className="mt-3 max-w-[60ch] text-muted">
        <span className="text-text">{title}.</span> {t.doneBody}
      </p>
      <div className="infobox mt-6 p-4">
        <label className="field-label" htmlFor="enlace-privado">
          {t.doneLink}
        </label>
        <div className="flex gap-2 border-0">
          <input id="enlace-privado" readOnly value={full} onFocus={(e) => e.currentTarget.select()} className="input min-w-0 flex-1" />
          <button
            type="button"
            className="btn btn-secondary h-11 shrink-0"
            onClick={() =>
              navigator.clipboard
                .writeText(full)
                .then(() => setCopied(true))
                .catch(() => {})
            }
          >
            {copied ? t.copied : t.copy}
          </button>
        </div>
        <p className="mt-2 border-0 text-[0.8125rem] text-muted">{t.doneNote}</p>
      </div>
      <Notes notes={candidate?.notes ?? []} />
      <div className="mt-6 flex flex-wrap gap-2">
        <Link href={href} className="btn btn-primary btn-lg">
          {t.doneTry}
        </Link>
        <Link href="/estudio" className="btn btn-get btn-lg">
          {t.doneMine}
        </Link>
      </div>
    </section>
  );
}

/** Lo que vio el chequeo automático, en palabras. Son avisos: no quieren decir que el juego esté mal. */
export function Notes({ notes }: { notes: { code: string; detail: string }[] }) {
  const t = useT().studio;
  if (notes.length === 0) return null;
  return (
    <div className="mt-5 text-sm">
      <h3 className="heading">{t.mine.notes}</h3>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">
        {notes.map((n) => (
          <li key={n.code}>{(t.notes[n.code] ?? ((d: string) => d))(n.detail)}</li>
        ))}
      </ul>
    </div>
  );
}
