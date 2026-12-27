"use client";

import { useRef, useState } from "react";
import { useT } from "@/components/i18n/I18nProvider";
import { prepareImage, prepareVideo, type PreparedMedia } from "@/lib/studio/browser";
import { LIMITS, MB } from "@/lib/studio/limits";
import { PackError } from "@/lib/studio/pack";

export type Images = PreparedMedia<"image/webp" | "image/png" | "image/jpeg">[];
export type Video = PreparedMedia<"video/mp4" | "video/webm"> | null;

/** Las imágenes de la ficha, con la portada primera, y un video opcional. */
export function MediaPicker({ images, video, onImages, onVideo }: { images: Images; video: Video; onImages: (images: Images) => void; onVideo: (video: Video) => void }) {
  const dict = useT();
  const t = dict.studio.publish;
  const imageInput = useRef<HTMLInputElement>(null);
  const videoInput = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const attempt = async (work: () => Promise<void>) => {
    setError(null);
    setBusy(true);
    try {
      await work();
    } catch (e) {
      const { code, detail } = e instanceof PackError ? e : { code: "bad_type", detail: "" };
      setError((dict.studio.problems[code] ?? dict.studio.problems.bad_type)(detail ?? ""));
    } finally {
      setBusy(false);
    }
  };
  const addImages = (files: File[]) =>
    attempt(async () => {
      const added: Images = [];
      for (const file of files.slice(0, LIMITS.images - images.length)) added.push(await prepareImage(file));
      // La misma imagen dos veces no suma nada.
      const seen = new Set(images.map((i) => i.media.sha256));
      onImages([...images, ...added.filter((i) => !seen.has(i.media.sha256))]);
    });

  return (
    <div className="space-y-6">
      <div>
        <p className="field-label">{t.images}</p>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {images.map((image, i) => (
            <li key={image.media.sha256} className="min-w-0">
              <div className="relative aspect-video overflow-hidden rounded-(--radius-screen) bg-surface-2">
                {/* eslint-disable-next-line @next/next/no-img-element -- una imagen que el autor acaba de elegir */}
                <img src={image.url} alt="" className="h-full w-full object-cover" />
                <button type="button" onClick={() => onImages(images.filter((_, j) => j !== i))} aria-label={t.remove(i + 1)} className="btn btn-secondary btn-sm btn-icon absolute right-1.5 top-1.5">
                  <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              </div>
              <div className="mt-1.5 text-[0.8125rem]">
                {i === 0 ? (
                  <span className="text-muted">{t.cover}</span>
                ) : (
                  <button type="button" onClick={() => onImages([image, ...images.filter((_, j) => j !== i)])} className="link">
                    {t.makeCover}
                  </button>
                )}
              </div>
            </li>
          ))}
          {images.length < LIMITS.images && (
            <li>
              <button
                type="button"
                disabled={busy}
                onClick={() => imageInput.current?.click()}
                className="flex aspect-video w-full items-center justify-center rounded-(--radius-screen) border-2 border-dashed border-line px-2 text-center text-sm text-muted hover:text-text"
              >
                {t.addImage}
              </button>
            </li>
          )}
        </ul>
        <input
          ref={imageInput}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          multiple
          hidden
          onChange={(e) => {
            void addImages(Array.from(e.currentTarget.files ?? []));
            e.currentTarget.value = "";
          }}
        />
        <p className="mt-1.5 text-[0.8125rem] text-muted">{t.imagesHint(LIMITS.images)}</p>
      </div>

      <div>
        <p className="field-label">{t.video}</p>
        {video ? (
          <div className="max-w-sm">
            <video src={video.url} controls muted playsInline preload="metadata" className="aspect-video w-full rounded-(--radius-screen) bg-surface-2" />
            <button type="button" onClick={() => onVideo(null)} className="link mt-1.5 text-[0.8125rem]">
              {t.removeVideo}
            </button>
          </div>
        ) : (
          <button type="button" disabled={busy} onClick={() => videoInput.current?.click()} className="btn btn-secondary btn-sm">
            {t.addVideo}
          </button>
        )}
        <input
          ref={videoInput}
          type="file"
          accept="video/mp4,video/webm"
          hidden
          onChange={(e) => {
            const file = e.currentTarget.files?.[0];
            e.currentTarget.value = "";
            if (file) void attempt(async () => onVideo(await prepareVideo(file)));
          }}
        />
        <p className="mt-1.5 text-[0.8125rem] text-muted">{t.videoHint(LIMITS.videoBytes / MB)}</p>
      </div>
      {error && (
        <p role="alert" className="rounded-(--radius-control) border border-danger px-3 py-2.5 text-sm">
          {error}
        </p>
      )}
    </div>
  );
}
