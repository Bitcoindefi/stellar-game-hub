/*
 * Service worker del Stellar Game Hub.
 *
 * Qué hace:
 *  - Estáticos con hash (/_next/static) y fuentes: cache primero, no cambian.
 *  - Tapas, capturas, íconos y SDK: responde del cache y refresca por detrás.
 *  - Páginas: red primero; si no hay red, la última copia guardada y, si no
 *    hay copia, la página "sin conexión".
 *
 * Qué NO hace: no toca pedidos a otros dominios (los juegos externos y, en
 * producción, los builds alojados, que vienen del origen de juegos), ni la
 * API, ni los pedidos internos de navegación de Next (RSC), que tienen su
 * propio manejo.
 *
 * Al cambiar la lógica, subí VERSION: se descartan los caches viejos.
 */
const VERSION = "v3";
const STATIC = `sgh-static-${VERSION}`;
const ASSETS = `sgh-assets-${VERSION}`;
const PAGES = `sgh-pages-${VERSION}`;
// Una página "sin conexión" por idioma.
const OFFLINE = { es: "/es/offline", en: "/en/offline" };
const offlineFor = (url) => (new URL(url).pathname.startsWith("/en") ? OFFLINE.en : OFFLINE.es);
const MAX_PAGES = 40;
const MAX_ASSETS = 160;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(PAGES)
      .then((cache) => Promise.all(Object.values(OFFLINE).map((url) => cache.add(new Request(url, { cache: "reload" })))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("sgh-") && !k.endsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function trim(cacheName, max) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - max)).map((k) => cache.delete(k)));
}

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) cache.put(request, res.clone());
  return res;
}

async function staleWhileRevalidate(request, cacheName, max) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);
  const refresh = fetch(request)
    .then((res) => {
      if (res.ok) cache.put(request, res.clone()).then(() => trim(cacheName, max));
      return res;
    })
    .catch(() => hit);
  return hit || refresh;
}

async function pageNetworkFirst(request) {
  const cache = await caches.open(PAGES);
  try {
    const res = await fetch(request);
    // Las redirecciones de idioma (URL sin prefijo) dependen del visitante: no se guardan.
    if (res.ok && res.type === "basic" && !res.redirected) {
      cache.put(request, res.clone()).then(() => trim(PAGES, MAX_PAGES));
    }
    return res;
  } catch {
    return (await cache.match(request)) || (await cache.match(offlineFor(request.url))) || Response.error();
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;
  // Navegación interna de Next (payloads RSC): se deja pasar tal cual.
  if (request.headers.has("RSC") || request.headers.has("Next-Router-Prefetch") || url.searchParams.has("_rsc")) return;

  if (request.mode === "navigate") {
    event.respondWith(pageNetworkFirst(request));
    return;
  }
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheFirst(request, STATIC));
    return;
  }
  if (/^\/(covers|screens|icons|sdk)\//.test(url.pathname) || url.pathname === "/icon.svg") {
    event.respondWith(staleWhileRevalidate(request, ASSETS, MAX_ASSETS));
  }
});
