/*
 * Stellar Game Hub: el marco de los juegos de la comunidad.
 *
 * Es la única página que el hub pone alrededor de un juego que subió un
 * desconocido. Vive en el origen de juegos, en /community/<nombre>/<versión>/_sgh/frame.html,
 * y hace dos cosas:
 *
 * 1. Abre el juego en un iframe con sandbox y sin allow-same-origin: corre con
 *    origen opaco y no puede leer nada de este origen, ni de los demás juegos.
 *    La CSP de esta página (src/lib/studio/serve.ts) sólo deja que ese iframe
 *    cargue archivos de la carpeta del propio juego: si intenta irse a otro
 *    sitio, el navegador lo frena.
 *
 * 2. Le guarda las partidas. El juego no tiene dónde, así que las deja acá, en
 *    una base con una entrada por juego, y las recibe al abrir. Un juego sólo
 *    puede tocar la suya: el nombre sale de la dirección de esta página, nunca
 *    de lo que diga el juego.
 *
 * Al hub no le manda nada. Licencia: MIT, como el resto del hub.
 */
(function () {
  "use strict";

  var DB = "sgh-community";
  var STORE = "saves";
  var MAX_SAVE = 256 * 1024;
  var MARK = "sgh-save:";

  var match = /^\/community\/([a-z0-9-]+)\/([^/]+)\/_sgh\/frame\.html$/.exec(location.pathname);
  if (!match) return;
  var slug = match[1];
  // Lo que se prueba en revisión no se mezcla con las partidas de la versión publicada.
  var key = match[2].indexOf("p-") === 0 ? "preview:" + slug : slug;
  var lang = new URLSearchParams(location.search).get("lang") === "en" ? "en" : "es";

  function store(mode, work) {
    return new Promise(function (resolve) {
      var open;
      try {
        open = indexedDB.open(DB, 1);
      } catch {
        resolve(null);
        return;
      }
      open.onupgradeneeded = function () {
        open.result.createObjectStore(STORE);
      };
      open.onerror = open.onblocked = function () {
        resolve(null);
      };
      open.onsuccess = function () {
        var request = work(open.result.transaction(STORE, mode).objectStore(STORE));
        request.onsuccess = function () {
          resolve(request.result);
          open.result.close();
        };
        request.onerror = function () {
          resolve(null);
          open.result.close();
        };
      };
    });
  }

  /** Sólo un objeto de textos, y chico. Cualquier otra cosa no se guarda. */
  function asSave(data) {
    if (!data || typeof data !== "object" || Array.isArray(data)) return null;
    var out = {};
    var names = Object.keys(data);
    for (var i = 0; i < names.length; i++) {
      if (typeof data[names[i]] !== "string") return null;
      out[names[i]] = data[names[i]];
    }
    var text = JSON.stringify(out);
    return text.length <= MAX_SAVE ? text : null;
  }

  store("readonly", function (saves) {
    return saves.get(key);
  }).then(function (saved) {
    var frame = document.createElement("iframe");
    frame.setAttribute("sandbox", "allow-scripts allow-pointer-lock");
    frame.setAttribute("allow", "autoplay; gamepad");
    frame.setAttribute("referrerpolicy", "no-referrer");
    frame.title = "Game";
    // El juego lo lee en el acto, sin esperar un mensaje (ver hosted-shim.js).
    frame.name = MARK + (typeof saved === "string" ? saved : "{}");
    frame.src = "../index.html?lang=" + lang;

    window.addEventListener("message", function (event) {
      if (event.source !== frame.contentWindow || !event.data || event.data.type !== "sgh:save") return;
      var text = asSave(event.data.data);
      if (text !== null) {
        store("readwrite", function (saves) {
          return saves.put(text, key);
        });
      }
    });

    // Los juegos de teclado responden sin que haga falta un clic: el foco pasa de largo.
    var focus = function () {
      frame.focus();
    };
    frame.addEventListener("load", focus);
    window.addEventListener("focus", focus);
    document.body.appendChild(frame);
  });
})();
