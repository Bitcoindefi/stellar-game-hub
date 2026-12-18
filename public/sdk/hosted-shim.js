/*
 * Stellar Game Hub: compatibilidad de los builds alojados con origen opaco.
 *
 * Un build servido desde un origen del hub corre en un iframe con sandbox y
 * sin allow-same-origin, o sea con origen opaco. Ahí tocar localStorage,
 * sessionStorage o document.cookie tira SecurityError, y muchos juegos web se
 * cortan apenas cargan. Este script va primero en el <head> de cada build
 * alojado: si el storage de verdad anda (origen de juegos separado), no hace
 * nada. Si no anda, pone uno en memoria. El juego se puede jugar, pero la
 * partida se pierde al recargar.
 *
 * Con origen opaco, además, todo pedido a los archivos del propio juego es de
 * otro origen. jQuery no se da cuenta (compara con location) y le suma el
 * header X-Requested-With, que obliga a un preflight CORS que los archivos
 * estáticos no contestan. Así que, sólo con origen opaco, ese header no sale.
 *
 * Licencia: MIT, como el resto del hub.
 */
(function (win, doc) {
  "use strict";

  function memoryStorage() {
    var data = Object.create(null);
    var api = {
      key: function (i) {
        var keys = Object.keys(data);
        return i >= 0 && i < keys.length ? keys[i] : null;
      },
      getItem: function (k) {
        k = String(k);
        return k in data ? data[k] : null;
      },
      setItem: function (k, v) {
        data[String(k)] = String(v);
      },
      removeItem: function (k) {
        delete data[String(k)];
      },
      clear: function () {
        data = Object.create(null);
      },
    };
    // Muchos juegos usan localStorage.algo = "..." en vez de setItem.
    return new Proxy(api, {
      get: function (target, prop) {
        if (prop === "length") return Object.keys(data).length;
        if (typeof prop === "symbol" || prop in target) return target[prop];
        return prop in data ? data[prop] : undefined;
      },
      set: function (target, prop, value) {
        if (typeof prop === "symbol" || prop in target) return false;
        data[prop] = String(value);
        return true;
      },
      has: function (target, prop) {
        return prop in target || prop in data;
      },
      deleteProperty: function (target, prop) {
        delete data[prop];
        return true;
      },
      ownKeys: function () {
        return Object.keys(data);
      },
      getOwnPropertyDescriptor: function (target, prop) {
        if (!(prop in data)) return undefined;
        return { value: data[prop], writable: true, enumerable: true, configurable: true };
      },
    });
  }

  function works(name) {
    try {
      var s = win[name];
      if (!s) return false;
      var probe = "__sgh_probe__";
      s.setItem(probe, "1");
      s.removeItem(probe);
      return true;
    } catch {
      return false;
    }
  }

  var patched = [];
  ["localStorage", "sessionStorage"].forEach(function (name) {
    if (works(name)) return;
    try {
      Object.defineProperty(win, name, { value: memoryStorage(), configurable: true, writable: false });
      patched.push(name);
    } catch {
      /* sin storage: el juego verá el error de siempre */
    }
  });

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

  win.__sghHostedShim = patched;
})(window, document);
