/*
 * La pantalla de cada rompecabezas en Stellar Game Hub (MIT, como la colección).
 *
 * Corre antes que el rompecabezas, que carga con defer, y le arma la página:
 * el tablero ocupa el lugar que hay, los botones quedan abajo y las
 * instrucciones se abren aparte, en español o en inglés. El juego en sí no se
 * toca: sigue siendo el build oficial, que encuentra sus elementos por id.
 *
 * Además:
 *  - con el dedo, arrastrar anda y el toque largo hace de clic derecho;
 *  - los rompecabezas que se escriben traen sus números en pantalla;
 *  - la partida se guarda sola y sigue donde quedó.
 */
(function () {
  "use strict";

  var H = window.HubPuzzles;
  var id = location.pathname.split("/").pop().replace(/\.html$/, "");
  var info = H.list[id];
  var ui = H.ui;
  var modes = info.modes || [[0, "", ""]];
  var label = function (mode) { return mode[H.lang === "es" ? 1 : 2]; };
  var byId = function (name) { return document.getElementById(name); };

  function make(tag, props, children) {
    var node = document.createElement(tag);
    Object.keys(props || {}).forEach(function (key) {
      if (key in node) node[key] = props[key];
      else node.setAttribute(key, props[key]);
    });
    (children || []).forEach(function (child) { node.append(child); });
    return node;
  }

  /* ---- La página ---- */

  var canvas = byId("puzzlecanvas");
  var original = { status: byId("statusbar"), types: byId("gametype"), desc: byId("permalink-desc"), seed: byId("permalink-seed") };

  // En inglés, las instrucciones son las que trae cada página: van desde la
  // segunda línea hasta los links del final.
  var rules = make("div", { className: "text" });
  if (H.lang === "es") rules.append(make("p", { textContent: info.es[2] }));
  else {
    var at = document.querySelectorAll("body > hr")[1];
    while (at && (at = at.nextSibling) && !(at.nodeName === "P" && at.align === "center")) rules.append(at.cloneNode(true));
  }
  var mouse = matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (info.modes)
    rules.append(make("ul", { className: "how" }, [
      make("li", {}, [make("b", { textContent: (mouse ? ui.click : ui.tap) + ": " }), label(modes[0])]),
      make("li", {}, [make("b", { textContent: (mouse ? ui.right : ui.hold) + ": " }), label(modes[1])]),
    ]));

  function button(name, text, icon) {
    var node = byId(name);
    node.textContent = "";
    if (icon) node.append(make("span", { className: "icon", textContent: icon, "aria-hidden": "true" }));
    node.append(make("span", { textContent: text }));
    return node;
  }
  function dialog(title, body) {
    var close = make("button", { type: "button", className: "close", textContent: ui.close });
    var node = make("dialog", { "aria-label": title }, [make("header", {}, [make("h2", { textContent: title }), close]), body]);
    close.onclick = function () { node.close(); };
    node.addEventListener("click", function (e) { if (e.target === node) node.close(); });
    // El menú original usa Escape para otra cosa.
    node.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      node.close();
    }, true);
    node.addEventListener("close", function () { canvas.focus(); });
    return node;
  }

  // El menú sigue siendo el formulario original: el juego lo busca por id y
  // saca del medio lo que un rompecabezas no tiene.
  var form = byId("gamemenu");
  var actions = [["restart", ui.restart], ["solve", ui.solve], ["specific", ui.specific], ["random", ui.random], ["prefs", ui.prefs]].map(function (pair) {
    return make("li", {}, [button(pair[0], pair[1])]);
  });
  var bar = [button("undo", ui.undo, "↶"), button("redo", ui.redo, "↷")];
  var fresh = button("new", ui.newGame, "＋");
  form.replaceChildren(make("ul", { className: "menu" }, [
    make("li", { className: "types" }, [make("h3", { textContent: ui.level }), original.types]),
    make("li", { className: "rest" }, [make("ul", {}, actions)]),
  ]));

  var rulesBox = dialog(ui.rules, make("div", {}, [rules, make("p", { className: "manual" }, [make("a", { href: "../doc/" + id + ".html#" + id, textContent: ui.manual })])]));
  var optionsBox = dialog(ui.options, form);
  var openRules = make("button", { type: "button", className: "rules", textContent: ui.rules });
  var openOptions = make("button", { type: "button", className: "options" }, [make("span", { className: "icon", textContent: "☰", "aria-hidden": "true" }), make("span", { textContent: ui.options })]);
  openRules.onclick = function () { rulesBox.showModal(); };
  openOptions.onclick = function () { optionsBox.showModal(); };
  form.addEventListener("click", function (e) {
    if (e.target.closest("button, input")) optionsBox.close();
  });

  var status = make("p", { className: "status", role: "status" });
  var wait = make("p", { className: "wait", textContent: ui.loading });
  var ready = byId("puzzle");
  var tools = make("div", { className: "tools" });
  // El original se queda escondido: el juego le escribe el estado, los links a
  // esta partida y el aviso de que ya arrancó.
  ready.replaceChildren(original.desc, original.seed);
  if (original.status) ready.append(original.status);

  // El juego lee de la página con qué tamaño arranca y las preferencias de
  // fábrica: tableros que se tocan bien en una pantalla angosta, y la casilla
  // elegida sigue elegida después de cada anotación.
  var small = { pattern: "10x10", filling: "9x7", loopy: "7x7t0de" };
  var setup = [];
  if (small[id] && innerWidth < 600) {
    var first = {};
    first[id.toUpperCase() + "_DEFAULT"] = small[id];
    setup.push(make("script", { type: "application/json", className: "environment", textContent: JSON.stringify(first) }));
  }
  if (info.modes === H.list.solo.modes || id === "undead") setup.push(make("script", { type: "text/plain", className: "preferences", textContent: "pencil-keep-highlight=true\n" }));

  document.querySelectorAll("head style").forEach(function (style) { style.remove(); });
  document.documentElement.lang = H.lang;
  document.title = H.name(id);
  document.body.replaceChildren(
    make("header", { className: "top" }, [
      make("a", { href: "../index.html?lang=" + H.lang, className: "back", textContent: "‹ " + ui.all }),
      make("h1", { textContent: H.name(id) }),
      openRules,
    ]),
    make("div", { id: "puzzlecanvascontain" }, [wait, canvas]),
    status, tools,
    make("nav", { className: "bar" }, [bar[0], bar[1], openOptions, fresh]),
    rulesBox, optionsBox, make("div", { hidden: true }, [ready].concat(setup))
  );
  canvas.setAttribute("aria-label", H.name(id));

  /* ---- Lo que el juego escribe, en el idioma de la página ---- */

  function translateIn(root) {
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    var node;
    while ((node = walker.nextNode())) {
      var text = node.nodeValue;
      var shown = H.translate(text.trim());
      if (shown !== text.trim()) node.nodeValue = text.replace(text.trim(), shown);
    }
  }
  if (original.status)
    new MutationObserver(function () {
      status.textContent = H.translate(original.status.textContent);
    }).observe(original.status, { childList: true, characterData: true, subtree: true });

  // Los cuadros que arma el juego: tamaño a medida, código y preferencias.
  new MutationObserver(function () {
    var box = byId("dlgform");
    if (!box || box.dataset.hub) return;
    box.dataset.hub = "1";
    var heading = box.querySelector("h2");
    if (heading.textContent.indexOf(info.en[0]) === 0) heading.textContent = H.translate(H.name(id) + heading.textContent.slice(info.en[0].length));
    translateIn(box);
    box.querySelectorAll('input[type="button"]').forEach(function (b) { b.value = b.value === "OK" ? ui.ok : ui.cancel; });
  }).observe(document.body, { childList: true });

  var toastTimer;
  function toast(text) {
    var node = document.querySelector(".toast") || document.body.appendChild(make("p", { className: "toast", role: "alert" }));
    // Los avisos de un valor que no va son decenas y vienen en inglés.
    var shown = H.translate(String(text));
    node.textContent = shown === String(text) && ui.refused ? ui.refused : shown;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { node.remove(); }, 4000);
  }
  window.alert = toast;

  /* ---- Qué hace cada toque ---- */

  var mode = 0;
  if (info.modes) {
    var group = make("div", { className: "modes", role: "group", "aria-label": ui.touch });
    modes.forEach(function (m, i) {
      var b = make("button", { type: "button", textContent: label(m), "aria-pressed": String(i === 0) });
      b.onclick = function () {
        mode = i;
        [].forEach.call(group.children, function (other, n) { other.setAttribute("aria-pressed", String(n === i)); });
        canvas.focus();
      };
      group.append(b);
    });
    tools.append(group);
  }

  function send(type, button, e) {
    canvas.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, view: window, clientX: e.clientX, clientY: e.clientY, button: button }));
  }

  // El juego sólo entiende el mouse, y con el dedo el navegador le manda un
  // clic recién al soltar: arrastrar no hacía nada. Acá cada toque pasa a ser
  // el botón que corresponde, desde que se apoya hasta que se levanta.
  var LONG = 420;
  var MOVED = 7;
  var hand = null;
  function press(button) {
    clearTimeout(hand.timer);
    hand.button = button;
    hand.down = true;
    send("mousedown", button, hand.start);
  }
  canvas.addEventListener("pointerdown", function (e) {
    var isMouse = e.pointerType === "mouse";
    if (isMouse && (mode === 0 || e.button !== 0)) return;
    e.preventDefault();
    if (hand) return;
    hand = { id: e.pointerId, down: false, start: { clientX: e.clientX, clientY: e.clientY } };
    if (isMouse || !info.modes) return press(modes[mode][0]);
    hand.timer = setTimeout(function () {
      press(modes[mode === 0 ? 1 : 0][0]);
      if (navigator.vibrate) navigator.vibrate(15);
    }, LONG);
  });
  canvas.addEventListener("pointermove", function (e) {
    if (!hand || e.pointerId !== hand.id) return;
    if (!hand.down) {
      if (Math.hypot(e.clientX - hand.start.clientX, e.clientY - hand.start.clientY) < MOVED) return;
      press(modes[mode][0]);
    }
    send("mousemove", hand.button, e);
  });
  function lift(e) {
    if (!hand || e.pointerId !== hand.id) return;
    clearTimeout(hand.timer);
    // Si el sistema se quedó con el toque antes de que hiciera algo, no cuenta.
    if (!hand.down && e.type === "pointerup") press(modes[mode][0]);
    if (hand.down) send("mouseup", hand.button, e.type === "pointerup" ? e : hand.start);
    hand = null;
  }
  canvas.addEventListener("pointerup", lift);
  canvas.addEventListener("pointercancel", lift);

  /* ---- Los números en pantalla ---- */

  function type(key) {
    canvas.focus();
    canvas.dispatchEvent(new KeyboardEvent("keydown", { key: key, bubbles: true, cancelable: true }));
  }
  // El código de la partida empieza con el tamaño: "3x3", "9j", "6de".
  function digits() {
    if (id === "filling") return 9;
    var size = /^#(\d+)(?:x(\d+))?/.exec(original.desc.getAttribute("href") || "");
    if (!size) return 9;
    return id === "solo" && size[2] ? size[1] * size[2] : Number(size[1]);
  }
  if (info.keys) {
    var keys = make("div", { className: "keys" });
    var drawn = "";
    var draw = function () {
      var all = info.keys === "monsters"
        ? [["g", ui.ghost], ["v", ui.vampire], ["z", ui.zombie]]
        : Array.from({ length: digits() }, function (_, i) { var k = i < 9 ? String(i + 1) : String.fromCharCode(88 + i); return [k, k.toUpperCase()]; });
      if (drawn === all.join()) return;
      drawn = all.join();
      keys.replaceChildren.apply(keys, all.map(function (pair) {
        var b = make("button", { type: "button", textContent: pair[1] });
        b.onclick = function () { type(pair[0]); };
        return b;
      }).concat(function () {
        var b = make("button", { type: "button", className: "erase", textContent: "⌫", "aria-label": ui.erase });
        b.onclick = function () { type("Backspace"); };
        return b;
      }()));
      keys.classList.toggle("words", info.keys === "monsters");
      keys.classList.toggle("many", all.length > 6);
      dispatchEvent(new Event("resize"));
    };
    draw();
    new MutationObserver(draw).observe(original.desc, { attributes: true, attributeFilter: ["href"] });
    tools.append(keys);
  }

  /* ---- La partida guardada ---- */

  var running = false;
  var saveTimer;
  function store() {
    if (!running) return;
    try {
      var pointer = Module._get_save_file();
      var text = UTF8ToString(pointer);
      Module._free_save_file(pointer);
      localStorage.setItem(H.saveKey(id), JSON.stringify({ at: Date.now(), started: !byId("undo").disabled, save: text }));
    } catch (e) {
      console.warn("No se pudo guardar la partida", e);
    }
  }
  function storeSoon() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(store, 250);
  }
  function restore() {
    var saved;
    try { saved = JSON.parse(localStorage.getItem(H.saveKey(id))); } catch { saved = null; }
    // Un link con código abre ese tablero, no el guardado.
    if (!saved || !saved.save || location.hash.length > 1) return;
    var bytes = new TextEncoder().encode(saved.save);
    var pos = 0;
    var failed = false;
    window.alert = function () { failed = true; };
    window.savefile_read_callback = function (buffer, length) {
      if (pos + length > bytes.length) return false;
      writeArrayToMemory(bytes.subarray(pos, pos + length), buffer);
      pos += length;
      return true;
    };
    Module._load_game();
    window.savefile_read_callback = null;
    window.alert = toast;
    if (failed) localStorage.removeItem(H.saveKey(id));
  }

  function start() {
    if (running) return;
    clearTimeout(giveUp);
    wait.remove();
    translateIn(original.types);
    try { restore(); } catch (e) { console.warn("No se pudo abrir la partida guardada", e); }
    running = true;
    dispatchEvent(new Event("resize"));
    canvas.addEventListener("mouseup", storeSoon);
    canvas.addEventListener("keydown", storeSoon);
    document.addEventListener("click", storeSoon);
    addEventListener("pagehide", store);
    document.addEventListener("visibilitychange", function () { if (document.hidden) store(); });
  }
  // El juego muestra #puzzle cuando terminó de arrancar.
  var giveUp = setTimeout(function () { wait.textContent = ui.failed; }, 20000);
  new MutationObserver(function () { if (ready.style.display !== "none") start(); }).observe(ready, { attributes: true, attributeFilter: ["style"] });
})();
