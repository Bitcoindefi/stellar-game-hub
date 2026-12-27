import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { framePolicy, playerUrl, usesHubSdk, type OriginConfig } from "@/lib/games/frame-policy";
import { decideRoute, gamesHostRedirects, isBuildFile } from "@/lib/routing";
import { communityManifest } from "@/lib/studio/manifest";
import { sha256 } from "@/lib/studio/pack";
import { approve, retired, setSwitch } from "@/lib/studio/registry";
import { forgetIndexes, FRAME_ATTRIBUTES, parseCommunityPath, parseRange, readCost, serveCommunity } from "@/lib/studio/serve";
import { requestUpload, submitPack } from "@/lib/studio/service";
import { slice, updateRegistry } from "@/lib/studio/store";
import { ANA, game, KEY, text, world, WEBP, GAME, type Made } from "./studio-fixtures";

const HUB = "https://stellargame.vercel.app";
const GAMES = "https://sgh-juegos.vercel.app";
const ORIGINS: OriginConfig = { hubOrigins: [HUB], gamesOrigins: [GAMES], gamesOrigin: GAMES };

beforeEach(forgetIndexes);

async function published(files = GAME) {
  const w = world();
  const made: Made = await game({}, files);
  w.chain.publish(ANA, "estrellas", made.build, made.metaHash);
  await requestUpload({ meta: made.meta, key: KEY, bytes: made.bytes.length }, w.deps);
  w.packs.set(w.packOf("estrellas"), made.bytes);
  await submitPack({ slug: "estrellas", key: KEY }, w.deps);
  const get = (pathname: string, headers: Record<string, string> = {}, over: { origin?: string; removed?: string[]; origins?: OriginConfig; dev?: boolean; method?: string; spend?: (cost: number) => boolean } = {}) => {
    const origin = over.origin ?? GAMES;
    return serveCommunity(new Request(`${origin}${pathname}`, { method: over.method, headers: { host: new URL(origin).host, ...headers } }), {
      registry: w.registry(),
      removed: new Set(over.removed ?? []),
      store: w.store,
      origins: over.origins ?? ORIGINS,
      hub: HUB,
      dev: over.dev ?? false,
      spend: over.spend ?? (() => true),
    });
  };
  return { w, made, get, live: `/community/estrellas/${made.build}/`, preview: `/community/estrellas/p-${KEY}/`, approve: () => updateRegistry(w.store, (r) => approve(r, "estrellas", w.codeOf("estrellas"), w.now())) };
}

const directives = (res: Response) =>
  Object.fromEntries(
    res.headers
      .get("content-security-policy")!
      .split("; ")
      .map((d) => [d.split(" ")[0], d.split(" ").slice(1).join(" ")]),
  );

describe("lo que se sirve es lo que se firmó", () => {
  it("cada archivo, byte a byte, con su tipo", async () => {
    const { get, live, approve, made } = await published();
    await approve();
    for (const file of GAME) {
      const res = await get(`${live}${file.path}`);
      expect(res.status).toBe(200);
      expect(await sha256(new Uint8Array(await res.arrayBuffer()))).toBe(await sha256(file.bytes));
    }
    // Con la lista y la ficha se rehacen las dos huellas del contrato.
    expect(await sha256(await (await get(`${live}_sgh/files.txt`)).text())).toBe(made.build);
    expect(await sha256(await (await get(`${live}_sgh/listing.json`)).text())).toBe(made.metaHash);
    const cover = await get(`${live}_sgh/media/${made.listing.images[0].sha256}.webp`);
    expect(cover.headers.get("content-type")).toBe("image/webp");
    expect(new Uint8Array(await cover.arrayBuffer())).toEqual(WEBP);
  });

  it("lee bien un índice más largo que la primera lectura", async () => {
    const files = [GAME[0], ...Array.from({ length: 499 }, (_, n) => ({ path: `${"carpeta-larga/".repeat(9)}${n}.txt`, bytes: text(String(n)) }))];
    const { get, live, approve } = await published(files);
    await approve();
    expect(await (await get(`${live}${files[421].path}`)).text()).toBe("420");
  });
});

describe("el encierro", () => {
  it("todo sale con sandbox sin allow-same-origin, y sólo puede pedir lo de su carpeta", async () => {
    const { get, live, approve } = await published();
    await approve();
    for (const file of ["index.html", "js/main.js"]) {
      const res = await get(live + file);
      const csp = directives(res);
      expect(csp.sandbox).toBe("allow-scripts allow-pointer-lock");
      expect(csp["default-src"]).toBe("'none'");
      expect(csp["connect-src"]).toBe(`${GAMES}${live} data: blob:`);
      expect(csp["form-action"]).toBe("'none'");
      expect(csp["frame-src"]).toBe("'none'");
      expect(csp["frame-ancestors"]).toBe(`${GAMES} ${HUB}`);
      for (const value of Object.values(csp)) expect(value).not.toMatch(/\*|'self'|https?:(\s|$)|allow-same-origin|allow-popups|allow-top/);
      expect(res.headers.get("permissions-policy")).toContain("publickey-credentials-get=()");
      expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    }
  });

  it("el marco deja ir a una sola carpeta, y sólo corre su script", async () => {
    const { get, live, approve } = await published();
    await approve();
    const csp = directives(await get(`${live}_sgh/frame.html`));
    expect(csp["frame-src"]).toBe(`${GAMES}${live}`);
    expect(csp["script-src"]).toBe(`${GAMES}/sdk/community-frame.js`);
    expect(csp["frame-ancestors"]).toBe(HUB);
    // El script del marco abre el juego con los mismos permisos que dice el código.
    const script = readFileSync(path.resolve(import.meta.dirname, "../public/sdk/community-frame.js"), "utf8");
    expect(script).toContain(`"sandbox", "${FRAME_ATTRIBUTES.sandbox}"`);
    expect(script).toContain(`"allow", "${FRAME_ATTRIBUTES.allow}"`);
    expect(script).not.toMatch(/window\.(parent|top)|opener/);
  });

  it("nunca desde el dominio del hub", async () => {
    const { get, live, approve } = await published();
    await approve();
    expect((await get(`${live}index.html`, {}, { origin: HUB })).status).toBe(404);
    // Sin origen de juegos configurado, en producción no sale de ningún lado.
    const none: OriginConfig = { hubOrigins: [HUB], gamesOrigins: [], gamesOrigin: null };
    expect((await get(`${live}index.html`, {}, { origins: none })).status).toBe(404);
    expect((await get(`${live}index.html`, {}, { origins: none, origin: HUB })).status).toBe(404);
    expect((await get(`${live}index.html`, {}, { origins: none, origin: "http://localhost:3000", dev: true })).status).toBe(200);
  });

  it("abierto como página lleva a la ficha: no sirve para alojar una página falsa", async () => {
    const { get, live, preview, approve } = await published();
    expect((await get(`${preview}index.html`, { "sec-fetch-dest": "document" })).status).toBe(403);
    await approve();
    const res = await get(`${live}index.html`, { "sec-fetch-dest": "document" });
    expect([res.status, res.headers.get("location")]).toEqual([302, `${HUB}/games/c-estrellas`]);
  });
});

describe("qué se puede pedir", () => {
  it("una ruta tramposa no llega a ningún lado", async () => {
    const { get, live, approve } = await published();
    await approve();
    const tricks = [
      "%2e%2e/index.html", "%2e%2e/%2e%2e/%2e%2e/etc/passwd", "js%2F..%2Findex.html", "js%2Fmain.js", "js%5Cmain.js", "%00", "index.html%00.js", "INDEX.HTML", "index.html/", "js/", "js", "", "_sgh/media/..%2Ffiles.txt",
      "_sgh/media/x.webp", "_sgh/pack", "_sgh/", "__proto__", "constructor", "%E0%A4%A",
    ];
    for (const trick of tricks) expect((await get(live + trick)).status, trick).toBe(404);
    expect(parseCommunityPath("/community/../games/x/index.html")).toBeNull();
    expect(parseCommunityPath("/community/estrellas/x")).toBeNull();
  });

  it("sin aprobar no lo ve nadie, aunque la huella esté en la red; con la clave, el autor", async () => {
    const { get, live, preview, approve } = await published();
    expect((await get(`${live}index.html`)).status).toBe(404);
    const mine = await get(`${preview}index.html`);
    expect(mine.status).toBe(200);
    expect(mine.headers.get("cache-control"), "nunca en la CDN").toMatch(/^private/);
    for (const wrong of ["f".repeat(32), "", KEY.slice(0, 31), `${KEY}0`, KEY.toUpperCase()]) expect((await get(`/community/estrellas/p-${wrong}/index.html`)).status, wrong).toBe(404);
    await approve();
    expect((await get(`${preview}index.html`)).status, "publicado, el enlace privado ya no abre nada").toBe(404);
    expect((await get(`${live}index.html`)).status).toBe(200);
  });

  it("de baja, retirado o con todo apagado, no se sirve; sin registro, tampoco", async () => {
    const { get, live, approve, w } = await published();
    await approve();
    expect((await get(`${live}index.html`, {}, { removed: ["c-estrellas"] })).status).toBe(410);
    expect((await get(`${live}js/main.js`, {}, { removed: ["c-estrellas"] })).status).toBe(410);
    await updateRegistry(w.store, (r) => setSwitch(r, "games", false, w.now()));
    expect((await get(`${live}index.html`)).status).toBe(404);
    await updateRegistry(w.store, (r) => setSwitch(r, "games", true, w.now()));
    await updateRegistry(w.store, (r) => retired(r, "estrellas", w.now()));
    expect((await get(`${live}index.html`)).status).toBe(404);
    const down = await serveCommunity(new Request(`${GAMES}${live}index.html`, { headers: { host: new URL(GAMES).host } }), { registry: null, removed: new Set(), store: w.store, origins: ORIGINS, hub: HUB, dev: false, spend: () => true });
    expect(down.status).toBe(503);
  });

  it("la entrada no queda en la CDN; lo demás, un mes y con etiqueta para vaciarlo", async () => {
    const { get, live, approve } = await published();
    await approve();
    expect((await get(`${live}index.html`)).headers.get("cache-control")).toBe("no-cache");
    const asset = await get(`${live}js/main.js`);
    expect(asset.headers.get("cache-control")).toBe("public, max-age=86400, s-maxage=2592000");
    expect(asset.headers.get("vercel-cache-tag")).toBe("c-estrellas");
    expect((await get(`${live}js/main.js`, { "if-none-match": asset.headers.get("etag")! })).status).toBe(304);
  });

  it("con una consulta va a la dirección que guarda la CDN: no se puede leer de Blob sin parar", async () => {
    const { get, live, approve } = await published();
    await approve();
    const res = await get(`${live}js/main.js?v=1`);
    expect([res.status, res.headers.get("location")]).toEqual([308, `${live}js/main.js`]);
    expect(res.headers.get("access-control-allow-origin")).toBe("*");
    expect((await get(`${live}index.html?lang=en`)).status, "el idioma llega").toBe(200);
  });

  it("pedidos parciales, para el audio y el video", async () => {
    const { get, live, approve } = await published();
    await approve();
    const part = await get(`${live}js/main.js`, { range: "bytes=0-7" });
    expect([part.status, part.headers.get("content-range"), await part.text()]).toEqual([206, "bytes 0-7/24", "document"]);
    expect(part.headers.get("cache-control"), "un pedazo no se guarda como si fuera el archivo").toMatch(/^private/);
    expect(await (await get(`${live}js/main.js`, { range: "bytes=-3" })).text()).toBe("a';");
    expect((await get(`${live}js/main.js`, { range: "bytes=900-" })).status).toBe(416);
    expect(parseRange("bytes=0-1,4-5", 10)).toBeNull();
    expect(parseRange("bytes=5-2", 10)).toBe(false);
    const head = await get(`${live}js/main.js`, {}, { method: "HEAD" });
    expect([head.headers.get("content-length"), await head.text()]).toEqual(["24", ""]);
  });

  it("los documentos, los pedazos y la vista privada no vuelven a leer Blob en cada pedido", async () => {
    const { get, live, preview, approve, w } = await published();
    const range = w.store.range;
    let reads = 0;
    w.store.range = (...args) => (reads++, range(...args));
    for (let i = 0; i < 5; i++) expect(await (await get(`${preview}js/main.js`)).text()).toBe("document.title = 'hola';");
    expect(reads, "el índice y el archivo").toBe(2);
    await approve();
    for (let i = 0; i < 5; i++) {
      expect((await get(`${live}index.html`)).status).toBe(200);
      expect(await (await get(`${live}js/main.js`, { range: "bytes=0-7" })).text()).toBe("document");
    }
    expect(reads, "se suma la entrada").toBe(3);
  });

  it("cuando se acaba el cupo de lecturas contesta que más tarde, sin tocar Blob", async () => {
    const { get, live, approve, w } = await published();
    await approve();
    w.store.range = async () => expect.unreachable("leyó Blob");
    const res = await get(`${live}index.html`, {}, { spend: () => false });
    expect([res.status, res.headers.get("retry-after"), res.headers.get("cache-control")]).toEqual([503, "60", "no-store"]);
    expect([readCost(10), readCost(9 * 1024 * 1024)], "un archivo grande gasta más").toEqual([1, 10]);
  });

  it("si Blob ignora el pedido parcial y manda todo, igual sale sólo el archivo", async () => {
    const stream = () => new Blob([text("0123456789")]).stream();
    expect(await new Response(slice(stream(), 3, 4)).text()).toBe("3456");
    expect(await new Response(slice(stream(), 0, 10)).text()).toBe("0123456789");
  });
});

describe("el launcher", () => {
  const manifest = async () => {
    const { w, approve } = await published();
    await approve();
    return communityManifest(w.registry().entries[0].live!, { origin: GAMES });
  };

  it("lo abre desde el origen de juegos, y no escucha nada de lo que diga", async () => {
    const g = await manifest();
    expect(playerUrl(g, "en", ORIGINS)).toBe(`${GAMES}${g.entry}?lang=en`);
    const policy = framePolicy(g, HUB, ORIGINS);
    expect(policy).toEqual({ profile: "community", sandbox: "allow-scripts allow-same-origin allow-pointer-lock", allow: "autoplay; gamepad", messageOrigins: [] });
    // Aunque alguien le pusiera el SDK a mano, no recibe el nombre ni la dirección del jugador.
    expect(usesHubSdk({ ...g, sdk: true, hostedSdk: true }, ORIGINS)).toBe(false);
  });

  it("si la entrada cayera en el dominio del hub, el marco pierde su origen", async () => {
    const g = await manifest();
    expect(framePolicy(g, HUB, { hubOrigins: [HUB], gamesOrigins: [], gamesOrigin: null }).sandbox).toBe("allow-scripts allow-pointer-lock");
    expect(framePolicy({ ...g, entry: `${HUB}${g.entry}` }, HUB, ORIGINS).sandbox).toBe("allow-scripts allow-pointer-lock");
  });
});

describe("las rutas", () => {
  const route = (pathname: string, over: object = {}) =>
    decideRoute({ host: "stellargame.vercel.app", pathname, gamesHost: "sgh-juegos.vercel.app", devGames: false, known: new Set(["2048"]), isRemoved: () => false, isPublished: (slug) => slug === "estrellas", ...over });

  it("un juego de la comunidad tiene la misma dirección que los demás", async () => {
    expect(await route("/es/games/c-estrellas")).toEqual({ kind: "community", lang: "es", slug: "estrellas", page: "game" });
    expect(await route("/en/play/c-estrellas")).toEqual({ kind: "community", lang: "en", slug: "estrellas", page: "play" });
    expect(await route("/es/games/c-otro")).toEqual({ kind: "unknown-game", lang: "es" });
    expect(await route("/es/games/c-estrellas", { isRemoved: () => true })).toEqual({ kind: "gone-page", lang: "es" });
    expect(await route("/es/games/c-estrellas", { isPublished: undefined })).toEqual({ kind: "unknown-game", lang: "es" });
  });

  it("en el origen de juegos, sus archivos pasan y lo demás sigue yendo al hub", async () => {
    const [rule] = gamesHostRedirects(GAMES, HUB);
    const { pathToRegexp } = await import("next/dist/compiled/path-to-regexp");
    const re = pathToRegexp(rule.source);
    expect(re.test("/community/estrellas/x/index.html")).toBe(false);
    for (const p of ["/api/studio/upload", "/communityx/a", "/es/games/c-estrellas"]) expect(re.test(p), p).toBe(true);
    expect(isBuildFile("/community/estrellas/x/LICENSE")).toBe(true);
    expect(isBuildFile("/community/estrellas/x")).toBe(false);
  });
});
