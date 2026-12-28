import { GUIDE_URL, guideSection } from "@/lib/gamedev/guide";
import { REPO_URL, SITE_URL } from "@/lib/site";
import { LIMITS, MB } from "@/lib/studio/limits";

/** Lo que un agente tiene que saber del hub para que el juego que arma entre. En inglés, como todo lo que es para agentes. */
export const GUIDE_TOPICS = ["publish", "godot", "checklist"] as const;
export type GuideTopic = (typeof GUIDE_TOPICS)[number];

const publish = () => `# Getting a game into Stellar Game Hub

There are two ways in.

## A. Upload it at ${SITE_URL}/publicar
The developer does this in the browser, signed in with their Stellar account. An agent prepares the folder; it can't publish.
- A folder, a ZIP or one HTML file, with \`index.html\` at its root.
- At most ${LIMITS.buildBytes / MB} MB and ${LIMITS.files} files, and ${LIMITS.fileBytes / MB} MB per file.
- Everything the game needs is inside the folder. Requests to any other site are blocked: no CDNs, web fonts, analytics or APIs.
- It runs in a sandboxed iframe with no origin of its own: no cookies, no IndexedDB, no threads (SharedArrayBuffer). \`localStorage\` works, up to 256 KB.
- No .br or .gz files, ads, payments, tokens or gambling.
- A person at the hub plays it before it goes in the store. The page says whether uploads are open right now.
- Rules: ${SITE_URL}/publicar/reglas

## B. Host it yourself and add it to the catalog
For games over the size limit, or that use scores and achievements. The limits in A don't apply; the site must allow being opened in an iframe. Steps: ${REPO_URL}/blob/main/README.es.md#cómo-sumar-un-juego
Scores and achievements use the hub SDK: ${REPO_URL}/blob/main/README.es.md#sdk-del-hub-opcional

## What makes it work well here
- Keyboard and touch from the start. Buttons of at least 44 px.
- Sound starts after the first tap or key. Browsers block it before that.
- Resize with the iframe, using devicePixelRatio. Pause on \`visibilitychange\`.
- Read \`?lang=es|en\` from the URL and ship both languages.`;

const FROM_GUIDE: Record<Exclude<GuideTopic, "publish">, string[]> = {
  godot: ["Antes de elegir Godot", "Cómo exportar para que ande en el hub"],
  checklist: ["Checklist de creación"],
};

export function hubGuide(topic: GuideTopic): string {
  if (topic === "publish") return publish();
  const sections = FROM_GUIDE[topic].map(guideSection).filter((s) => s !== null);
  return sections.length > 0 ? sections.join("\n\n") : `Read it here: ${GUIDE_URL}`;
}
