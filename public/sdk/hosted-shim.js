/*
 * Stellar Game Hub: compatibilidad de los builds alojados.
 *
 * Va primero en el <head> de cada build alojado (public/games/<id>/).
 *
 * 1. Storage. Un build servido desde un origen del hub corre con sandbox y
 *    sin allow-same-origin, o sea con origen opaco. Ahí tocar localStorage,
 *    sessionStorage o document.cookie tira SecurityError, y muchos juegos web
 *    se cortan apenas cargan. Si pasa eso, este script pone un storage en
 *    memoria: el juego se puede jugar, pero la partida se pierde al recargar.
 *    Si el storage anda (origen de juegos separado), lo deja, pero le da a
 *    cada juego su propio espacio: todas las claves van con el prefijo
 *    "game:<id>:", donde <id> sale de la ruta /games/<id>/. Así un juego que
 *    hace localStorage.clear() (A Dark Room, al reiniciar) sólo borra lo
 *    suyo, y key(), length y las claves que ve son sólo las suyas.
 *    Un error de cuota al guardar no apaga el storage de verdad: sólo un
 *    SecurityError al leer manda al storage en memoria.
 *    IndexedDB, lo mismo: los ports y Neverball guardan con IDBFS en bases
 *    con el nombre del punto de montaje ("/settings", "/pingus-user"), que
 *    en el origen de juegos compartirían todos. open() y deleteDatabase()
 *    les suman el prefijo "game:<id>:" y databases() lista sólo las del
 *    juego. Lo único que se nota desde el juego es db.name, con el prefijo.
 *
 *    Un juego de la comunidad (/community/) corre siempre con origen opaco,
 *    así que guarda por otro lado: el marco del hub que lo contiene
 *    (community-frame.js) le deja lo guardado en window.name, que se puede leer
 *    en el acto, y recibe cada cambio por postMessage. Sólo su localStorage, y
 *    hasta 256 KB. Ningún otro juego lo ve.
 *
 * 2. Pedidos. Con origen opaco, todo pedido a los archivos del propio juego
 *    es de otro origen. jQuery no se da cuenta (compara con location) y le
 *    suma el header X-Requested-With, que obliga a un preflight CORS que los
 *    archivos estáticos no contestan. Así que, sólo con origen opaco, ese
 *    header no sale. Y un Worker se arma desde un blob que importa el script.
 *
 * 3. Links. El iframe no puede abrir pestañas (no tiene allow-popups) y un
 *    link a otro sitio que se abre en el mismo marco saca al jugador del
 *    juego. Dentro del reproductor, un link a otro sitio o con
 *    target="_blank", o un window.open, se le pide al hub con
 *    { type: "sgh:open", url }: el hub lo abre en una pestaña nueva, sin
 *    darle acceso a nada (noopener). Abierto directo, sin el hub, los links
 *    andan como siempre.
 *
 * Licencia: MIT, como el resto del hub.
 */
(function (win, doc) {
  "use strict";

  /*
   * Un objeto con la forma de Storage sobre cuatro operaciones. Muchos juegos
   * usan localStorage.algo = "..." en vez de setItem, así que va en un Proxy.
   */
  function storageFacade(ops) {
    var api = {
      key: function (i) {
        var keys = ops.keys();
        i = Number(i);
        return i >= 0 && i < keys.length ? keys[i] : null;
      },
      getItem: function (k) {
        return ops.get(String(k));
      },
      setItem: function (k, v) {
        ops.set(String(k), String(v));
      },
      removeItem: function (k) {
        ops.remove(String(k));
      },
      clear: function () {
        ops.keys().forEach(function (k) {
          ops.remove(k);
        });
      },
    };
    return new Proxy(api, {
      get: function (target, prop) {
        if (prop === "length") return ops.keys().length;
        if (typeof prop === "symbol" || prop in target) return target[prop];
        var v = ops.get(prop);
        return v === null ? undefined : v;
      },
      set: function (target, prop, value) {
        if (typeof prop === "symbol" || prop in target) return false;
        ops.set(prop, String(value));
        return true;
      },
      has: function (target, prop) {
        return prop in target || (typeof prop === "string" && ops.get(prop) !== null);
      },
      deleteProperty: function (target, prop) {
        if (typeof prop === "string") ops.remove(prop);
        return true;
      },
      ownKeys: function () {
        return ops.keys();
      },
      getOwnPropertyDescriptor: function (target, prop) {
        if (typeof prop !== "string") return undefined;
        var v = ops.get(prop);
        if (v === null) return undefined;
        return { value: v, writable: true, enumerable: true, configurable: true };
      },
    });
  }

  /** `saved`: con qué arranca. `changed`: a quién avisarle de cada cambio. */
  function memoryOps(saved, changed) {
    var data = Object.create(null);
    Object.keys(saved || {}).forEach(function (k) {
      if (typeof saved[k] === "string") data[k] = saved[k];
    });
    var touch = function () {
      if (changed) changed(data);
    };
    return {
      keys: function () {
        return Object.keys(data);
      },
      get: function (k) {
        return k in data ? data[k] : null;
      },
      set: function (k, v) {
        data[k] = v;
        touch();
      },
      remove: function (k) {
        delete data[k];
        touch();
      },
    };
  }

  /* Lo que guarda un juego de la comunidad: viaja en window.name y por mensajes al marco. */
  var SAVE_MARK = "sgh-save:";

  function savedByFrame() {
    try {
      if (win.origin !== "null" || String(win.name).indexOf(SAVE_MARK) !== 0) return null;
      var data = JSON.parse(win.name.slice(SAVE_MARK.length));
      return data && typeof data === "object" ? data : {};
    } catch {
      return null;
    }
  }

  function saveToFrame() {
    var timer = null;
    var latest = null;
    var send = function () {
      timer = null;
      // window.name también, así el juego conserva lo suyo si se recarga solo.
      win.name = SAVE_MARK + JSON.stringify(latest);
      win.parent.postMessage({ type: "sgh:save", data: latest }, "*");
    };
    if (win.addEventListener) {
      win.addEventListener("pagehide", function () {
        if (timer === null) return;
        win.clearTimeout(timer);
        send();
      });
    }
    return function (data) {
      latest = data;
      if (timer === null) timer = win.setTimeout(send, 250);
    };
  }

  /** Las claves de `real` que empiezan con `prefix`, vistas sin el prefijo. */
  function scopedOps(real, prefix) {
    return {
      keys: function () {
        var out = [];
        for (var i = 0; i < real.length; i++) {
          var k = real.key(i);
          if (k !== null && k.indexOf(prefix) === 0) out.push(k.slice(prefix.length));
        }
        return out;
      },
      get: function (k) {
        return real.getItem(prefix + k);
      },
      set: function (k, v) {
        real.setItem(prefix + k, v);
      },
      remove: function (k) {
        real.removeItem(prefix + k);
      },
    };
  }

  /** El id del juego, de /games/<id>/...; "" fuera de /games/. */
  function gameId() {
    try {
      var m = /^\/games\/([^/]+)\//.exec(win.location.pathname);
      return m ? m[1] : "";
    } catch {
      return "";
    }
  }

  /**
   * El storage de verdad, o null si no se puede usar. Sólo cuenta como "no
   * anda" un error al tocarlo o al leer (SecurityError con origen opaco): un
   * storage lleno sigue siendo el de verdad y guarda las partidas de siempre.
   */
  function realStorage(name) {
    try {
      var s = win[name];
      if (!s) return null;
      s.getItem("__sgh_probe__");
      return s;
    } catch {
      return null;
    }
  }

  var patched = [];
  var prefix = "game:" + gameId() + ":";
  ["localStorage", "sessionStorage"].forEach(function (name) {
    var real = realStorage(name);
    var saved = !real && name === "localStorage" ? savedByFrame() : null;
    var facade = storageFacade(real ? scopedOps(real, prefix) : memoryOps(saved, saved ? saveToFrame() : null));
    try {
      Object.defineProperty(win, name, { value: facade, configurable: true, writable: false });
      patched.push(real ? name + ":scoped" : saved ? name + ":frame" : name);
    } catch {
      /* no se pudo reemplazar: el juego verá el storage de siempre */
    }
  });

  var idb = null;
  try {
    idb = win.indexedDB || null;
  } catch {
    idb = null;
  }
  if (idb && typeof idb.open === "function" && typeof idb.deleteDatabase === "function") {
    var idbOpen = idb.open;
    var idbDelete = idb.deleteDatabase;
    var idbList = idb.databases;
    try {
      Object.defineProperty(idb, "open", {
        configurable: true,
        writable: true,
        value: function (name, version) {
          return arguments.length > 1 ? idbOpen.call(idb, prefix + String(name), version) : idbOpen.call(idb, prefix + String(name));
        },
      });
      Object.defineProperty(idb, "deleteDatabase", {
        configurable: true,
        writable: true,
        value: function (name) {
          return idbDelete.call(idb, prefix + String(name));
        },
      });
      if (typeof idbList === "function") {
        Object.defineProperty(idb, "databases", {
          configurable: true,
          writable: true,
          value: function () {
            return idbList.call(idb).then(function (list) {
              return list
                .filter(function (d) {
                  return d && typeof d.name === "string" && d.name.indexOf(prefix) === 0;
                })
                .map(function (d) {
                  return { name: d.name.slice(prefix.length), version: d.version };
                });
            });
          },
        });
      }
      patched.push("indexedDB:scoped");
    } catch {
      /* no se pudo reemplazar: el juego verá el IndexedDB de siempre */
    }
  }

  var cookieWorks = true;
  try {
    void doc.cookie;
  } catch {
    cookieWorks = false;
  }
  if (!cookieWorks) {
    var jar = Object.create(null);
    try {
      Object.defineProperty(doc, "cookie", {
        configurable: true,
        get: function () {
          return Object.keys(jar)
            .map(function (k) {
              return k + "=" + jar[k];
            })
            .join("; ");
        },
        set: function (value) {
          var pair = String(value).split(";")[0];
          var eq = pair.indexOf("=");
          if (eq < 1) return;
          var name = pair.slice(0, eq).trim();
          var val = pair.slice(eq + 1).trim();
          var expired = /;\s*(max-age=0|expires=thu, 01 jan 1970)/i.test(String(value));
          if (expired) delete jar[name];
          else jar[name] = val;
        },
      });
      patched.push("cookie");
    } catch {
      /* idem */
    }
  }

  var XHR = win.XMLHttpRequest;
  if (win.origin === "null" && XHR && XHR.prototype && XHR.prototype.setRequestHeader) {
    var setHeader = XHR.prototype.setRequestHeader;
    XHR.prototype.setRequestHeader = function (name, value) {
      if (String(name).toLowerCase() === "x-requested-with") return;
      return setHeader.call(this, name, value);
    };
    patched.push("x-requested-with");
  }

  // Un Worker tiene que salir de un script del mismo origen, y con origen
  // opaco ninguno lo es. Se arma desde un blob que importa el script original.
  var NativeWorker = win.Worker;
  if (win.origin === "null" && NativeWorker && win.Blob && win.URL && win.URL.createObjectURL) {
    var HubWorker = function (url, options) {
      if (options && options.type === "module") return new NativeWorker(url, options);
      var abs = new win.URL(String(url), doc.baseURI).href;
      var blob = new win.Blob(["importScripts(" + JSON.stringify(abs) + ");"], { type: "text/javascript" });
      return new NativeWorker(win.URL.createObjectURL(blob), options);
    };
    HubWorker.prototype = NativeWorker.prototype;
    win.Worker = HubWorker;
    patched.push("worker");
  }

  // Links a otros sitios: se los pide al hub, que los abre en otra pestaña.
  var framed;
  try {
    framed = win.parent != null && win.parent !== win;
  } catch {
    framed = true;
  }
  if (framed && doc.addEventListener && win.URL) {
    var here = (function () {
      try {
        return new win.URL(win.location.href).origin;
      } catch {
        return "";
      }
    })();
    var webUrl = function (raw) {
      try {
        var u = new win.URL(String(raw), doc.baseURI);
        return u.protocol === "https:" || u.protocol === "http:" ? u : null;
      } catch {
        return null;
      }
    };
    var openViaHub = function (href) {
      try {
        win.parent.postMessage({ type: "sgh:open", url: href }, "*");
      } catch {
        /* sin hub: no pasa nada */
      }
    };
    doc.addEventListener("click", function (event) {
      if (event.defaultPrevented || event.button !== 0) return;
      var el = event.target;
      var link = el && el.closest ? el.closest("a[href]") : null;
      if (!link) return;
      var url = webUrl(link.getAttribute("href"));
      if (!url) return;
      var target = (link.getAttribute("target") || "").toLowerCase();
      var newTab = target !== "" && target !== "_self" && target !== "_parent" && target !== "_top";
      if (url.origin === here && !newTab) return;
      event.preventDefault();
      openViaHub(url.href);
    });
    var nativeOpen = win.open;
    win.open = function (raw) {
      var url = raw ? webUrl(raw) : null;
      if (url) {
        openViaHub(url.href);
        return null;
      }
      return nativeOpen ? nativeOpen.apply(win, arguments) : null;
    };
    patched.push("links");
  }

  win.__sghHostedShim = patched;
})(window, document);
