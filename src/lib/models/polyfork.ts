/**
 * Búsqueda de modelos 3D en Polyfork (https://polyfork.dev) para la sección
 * de creadores. El hub no guarda copias de nada: consulta su API pública en
 * cada búsqueda y enlaza a la página y al GLB de cada modelo en su sitio.
 *
 * Polyfork deja que un sitio de terceros busque en su catálogo sin licencia
 * de plataforma si (polyfork.dev/licensing): dice que los modelos son de
 * Polyfork donde se eligen, manda un User-Agent con el nombre del producto,
 * pide por uso y no el catálogo entero, y espera cuando responde 429.
 *
 * Este módulo es puro (sin red) para poder probarlo: arma la consulta y
 * limpia la respuesta. El pedido lo hace `src/app/api/models/route.ts`.
 */

export const POLYFORK_ORIGIN = "https://polyfork.dev";
export const POLYFORK_API = `${POLYFORK_ORIGIN}/api/assets`;
export const POLYFORK_LICENSE = `${POLYFORK_ORIGIN}/licensing`;

/** Los tipos de Polyfork que tienen sentido para un juego. */
export const MODEL_KINDS = ["prop", "building", "vehicle", "character", "animal", "terrain"] as const;
export type ModelKind = (typeof MODEL_KINDS)[number];

export const PER_PAGE = 24;
/** Tope de páginas: alcanza para buscar y evita recorrer el catálogo entero. */
export const MAX_PAGE = 10;
export const MAX_QUERY = 60;

export type Model = {
  id: string;
  title: string;
  kind: string;
  triangles: number | null;
  /** Ficha del modelo en polyfork.dev. */
  page: string;
  thumbnail: string | null;
  /** Descarga directa del GLB desde su CDN (no pide cuenta). */
  glb: string;
  /** Medidas en metros. */
  size: { x: number; y: number; z: number } | null;
  rigged: boolean;
};

export type ModelSearch = { query: string; kind: ModelKind | null; page: number; lang: "es" | "en" };

export type ModelResults = {
  /** Lo que se buscó de verdad en Polyfork (en inglés). */
  query: string;
  total: number;
  page: number;
  hasMore: boolean;
  models: Model[];
};

const isKind = (value: string | null): value is ModelKind => MODEL_KINDS.includes(value as ModelKind);

/** Lee y acota lo que llega del navegador: nada de eso va tal cual a Polyfork. */
export function parseSearch(params: URLSearchParams): ModelSearch {
  const query = (params.get("q") ?? "")
    .normalize("NFC")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_QUERY);
  const kind = params.get("kind");
  const page = Number.parseInt(params.get("page") ?? "1", 10);
  return {
    query,
    kind: isKind(kind) ? kind : null,
    page: Number.isFinite(page) ? Math.min(Math.max(page, 1), MAX_PAGE) : 1,
    lang: params.get("lang") === "en" ? "en" : "es",
  };
}

/*
 * El catálogo de Polyfork está en inglés: "árbol" no encuentra nada y "tree"
 * encuentra cien. Para quien busca en español se traducen las palabras más
 * comunes de un juego; las que no están en la lista pasan igual.
 */
const ES_TO_EN: Record<string, string> = {
  // naturaleza
  arbol: "tree", pino: "pine", palmera: "palm", arbusto: "bush", flor: "flower", pasto: "grass",
  hierba: "grass", roca: "rock", piedra: "stone", montana: "mountain", colina: "hill", cerro: "hill",
  lago: "lake", rio: "river", hongo: "mushroom", tronco: "log",
  // construcciones
  casa: "house", castillo: "castle", torre: "tower", muro: "wall", pared: "wall", puente: "bridge",
  iglesia: "church", granja: "farm", molino: "windmill", tienda: "shop", edificio: "building",
  puerta: "door", cabana: "cabin", templo: "temple", faro: "lighthouse", pozo: "well", carpa: "tent",
  // vehículos
  auto: "car", coche: "car", carro: "car", camion: "truck", tren: "train", barco: "boat", bote: "boat",
  nave: "spaceship", avion: "airplane", bicicleta: "bicycle", moto: "motorcycle", tanque: "tank",
  carreta: "cart", helicoptero: "helicopter", cohete: "rocket",
  // personajes
  caballero: "knight", soldado: "soldier", mago: "wizard", guerrero: "warrior", zombi: "zombie",
  esqueleto: "skeleton", pirata: "pirate", rey: "king", reina: "queen", granjero: "farmer",
  aldeano: "villager", hombre: "man", mujer: "woman",
  // animales
  perro: "dog", gato: "cat", caballo: "horse", vaca: "cow", oveja: "sheep", cerdo: "pig",
  gallina: "chicken", pollo: "chicken", pez: "fish", peces: "fish", pajaro: "bird", lobo: "wolf", oso: "bear",
  // objetos
  espada: "sword", escudo: "shield", arco: "bow", hacha: "axe", cofre: "chest", barril: "barrel",
  caja: "crate", cerca: "fence", valla: "fence", mesa: "table", silla: "chair", cama: "bed",
  lampara: "lamp", antorcha: "torch", moneda: "coin", llave: "key", pocion: "potion", bandera: "flag",
};
const ES_STOPWORDS = new Set(["de", "del", "la", "el", "los", "las", "un", "una", "unos", "unas", "con", "y", "para"]);

const fold = (word: string) => word.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

function translateWord(word: string): string {
  const w = fold(word);
  return ES_TO_EN[w] ?? ES_TO_EN[w.replace(/s$/, "")] ?? ES_TO_EN[w.replace(/es$/, "")] ?? word;
}

/** La consulta que se manda a Polyfork. */
export function catalogQuery(query: string, lang: "es" | "en"): string {
  if (lang !== "es") return query;
  return query
    .split(" ")
    .filter((w) => w && !ES_STOPWORDS.has(fold(w)))
    .map(translateWord)
    .join(" ");
}

export function upstreamUrl(search: ModelSearch): string {
  const url = new URL(POLYFORK_API);
  const q = catalogQuery(search.query, search.lang);
  if (q) url.searchParams.set("q", q);
  if (search.kind) url.searchParams.set("class", search.kind);
  url.searchParams.set("free", "1");
  url.searchParams.set("per_page", String(PER_PAGE));
  url.searchParams.set("page", String(search.page));
  return url.href;
}

const ID = /^[a-z0-9][a-z0-9-]{0,120}$/;

/** Sólo se aceptan links a polyfork.dev: la respuesta no decide a dónde lleva un botón. */
function polyforkUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    return url.origin === POLYFORK_ORIGIN ? url.href : null;
  } catch {
    return null;
  }
}

const positive = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;

function toSize(value: unknown): Model["size"] {
  if (!value || typeof value !== "object") return null;
  const { x, y, z } = value as Record<string, unknown>;
  const [sx, sy, sz] = [positive(x), positive(y), positive(z)];
  return sx && sy && sz ? { x: sx, y: sy, z: sz } : null;
}

/** Un asset de la API, ya limpio. Los que no son gratis o no tienen id válido quedan afuera. */
export function toModel(raw: unknown): Model | null {
  if (!raw || typeof raw !== "object") return null;
  const a = raw as Record<string, unknown>;
  if (typeof a.id !== "string" || !ID.test(a.id) || a.free !== true) return null;
  const id = a.id;
  const title = typeof a.title === "string" && a.title.trim() ? a.title.trim().slice(0, 120) : id;
  const download = a.download && typeof a.download === "object" ? (a.download as Record<string, unknown>) : {};
  const triangles = positive(a.triangles);
  return {
    id,
    title,
    kind: typeof a.class === "string" && /^[a-z]{1,20}$/.test(a.class) ? a.class : "prop",
    triangles: triangles === null ? null : Math.round(triangles),
    page: polyforkUrl(a.page) ?? `${POLYFORK_ORIGIN}/asset/${id}`,
    thumbnail: polyforkUrl(a.thumbnail),
    glb: polyforkUrl(download.glb) ?? `${POLYFORK_ORIGIN}/cdn/${id}.glb`,
    size: toSize(a.size_m),
    rigged: a.has_rig === true || a.has_skeleton === true,
  };
}

export function toResults(data: unknown, search: ModelSearch): ModelResults {
  const body = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
  const assets = Array.isArray(body.assets) ? body.assets : [];
  const total = typeof body.total === "number" && Number.isFinite(body.total) && body.total > 0 ? Math.floor(body.total) : 0;
  return {
    query: catalogQuery(search.query, search.lang),
    total,
    page: search.page,
    hasMore: search.page < MAX_PAGE && search.page * PER_PAGE < total,
    models: assets.map(toModel).filter((m): m is Model => m !== null),
  };
}
