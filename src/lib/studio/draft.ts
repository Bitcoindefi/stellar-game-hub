import type { GameManifest } from "@/lib/games/types";
import { LOCALES, type Locale } from "@/lib/i18n/config";
import { communityId } from "./ids";
import { cleanLine, cleanText, cleanUrl, TEXT_LIMITS, type Listing, type ListingField, type ListingMedia, type ListingText } from "./listing";
import { isSlug } from "./listing-slug";
import { RULES_VERSION } from "./rules-version";

/** Lo que el autor lleva escrito en el formulario, todavía sin limpiar ni firmar. */
export type Draft = {
  title: string;
  slug: string;
  langs: Locale[];
  text: Record<Locale, ListingText>;
  genres: string[];
  players: Listing["players"];
  orientation: Listing["orientation"];
  touch: Listing["touch"];
  author: string;
  authorUrl: string;
  license: Listing["license"];
  repoUrl: string;
  credits: string;
  accepted: boolean;
};

const NO_TEXT: ListingText = { tagline: "", description: "", controls: "" };

export const emptyDraft = (lang: Locale): Draft => ({
  title: "",
  slug: "",
  langs: [lang],
  text: { es: NO_TEXT, en: NO_TEXT },
  genres: [],
  players: "one",
  orientation: "any",
  touch: "yes",
  author: "",
  authorUrl: "",
  license: "Propietaria",
  repoUrl: "",
  credits: "",
  accepted: false,
});

/** La ficha que ya había mandado, para una versión nueva. Las reglas se aceptan de nuevo cada vez. */
export const draftFrom = (listing: Listing): Draft => ({
  title: listing.title,
  slug: listing.slug,
  langs: LOCALES.filter((lang) => listing.text[lang]),
  text: { es: listing.text.es ?? NO_TEXT, en: listing.text.en ?? NO_TEXT },
  genres: listing.genres,
  players: listing.players,
  orientation: listing.orientation,
  touch: listing.touch,
  author: listing.author,
  authorUrl: listing.authorUrl ?? "",
  license: listing.license,
  repoUrl: listing.repoUrl ?? "",
  credits: listing.credits ?? "",
  accepted: false,
});

export type Media = { images: ListingMedia[]; video: ListingMedia | null };

/** La ficha limpia, lista para firmar, o los campos que faltan en el orden del formulario. */
export function composeListing(draft: Draft, media: Media, key: string): { listing: Listing; missing: [] } | { listing: null; missing: ListingField[] } {
  const missing: ListingField[] = [];
  const need = (field: ListingField, value: string, max: number) => {
    if (!value || value.length > max) missing.push(field);
    return value;
  };
  const link = (field: ListingField, raw: string) => {
    const url = raw.trim() ? cleanUrl(raw) : null;
    if (raw.trim() && !url) missing.push(field);
    return url;
  };

  const title = need("title", cleanLine(draft.title), TEXT_LIMITS.title);
  if (!isSlug(draft.slug)) missing.push("slug");
  const text: Listing["text"] = {};
  for (const lang of LOCALES) {
    if (!draft.langs.includes(lang)) continue;
    const raw = draft.text[lang];
    text[lang] = {
      tagline: need("tagline", cleanLine(raw.tagline), TEXT_LIMITS.tagline),
      description: need("description", cleanText(raw.description), TEXT_LIMITS.description),
      controls: need("controls", cleanLine(raw.controls), TEXT_LIMITS.controls),
    };
  }
  if (draft.langs.length === 0) missing.push("text");
  if (draft.genres.length === 0) missing.push("genres");
  const author = need("author", cleanLine(draft.author), TEXT_LIMITS.author);
  const authorUrl = link("authorUrl", draft.authorUrl);
  const repoUrl = link("repoUrl", draft.repoUrl);
  const credits = cleanText(draft.credits) || null;
  if (credits && credits.length > TEXT_LIMITS.credits) missing.push("credits");
  if (media.images.length === 0) missing.push("images");
  if (!draft.accepted) missing.push("rules");
  if (missing.length > 0) return { listing: null, missing: [...new Set(missing)] };

  return {
    missing: [],
    listing: {
      format: 1,
      slug: draft.slug,
      title,
      text,
      genres: draft.genres,
      players: draft.players,
      orientation: draft.orientation,
      touch: draft.touch,
      author,
      authorUrl,
      license: draft.license,
      repoUrl,
      credits,
      images: media.images as Listing["images"],
      video: media.video as Listing["video"],
      rules: RULES_VERSION,
      key,
    },
  };
}

/** Cómo se va a ver en la tienda, con lo que hay escrito hasta ahora. */
export function draftManifest(draft: Draft, cover: string | null, fallback: { title: string; tagline: string }): GameManifest {
  const texts = Object.fromEntries(
    draft.langs.map((lang) => [lang, { ...draft.text[lang], tagline: cleanLine(draft.text[lang].tagline) || fallback.tagline }]),
  ) as Partial<Record<Locale, ListingText>>;
  const first = texts[draft.langs[0]] ?? { ...NO_TEXT, tagline: fallback.tagline };
  return {
    id: communityId(draft.slug || "vista-previa"),
    title: cleanLine(draft.title) || fallback.title,
    ...first,
    genres: draft.genres.length > 0 ? draft.genres : ["Casual"],
    entry: "about:blank",
    orientation: draft.orientation,
    touch: draft.touch,
    author: { name: cleanLine(draft.author) || "…" },
    license: draft.license,
    origin: "community-build",
    sdk: false,
    achievements: [],
    cover: { from: "#202022", to: "#2c2c2f", glyph: "grid", ...(cover ? { image: cover } : {}) },
    community: { slug: draft.slug, author: "", build: "", meta: "", version: 0, tx: null, players: draft.players, credits: null, images: cover ? [cover] : [], video: null, texts },
  };
}
