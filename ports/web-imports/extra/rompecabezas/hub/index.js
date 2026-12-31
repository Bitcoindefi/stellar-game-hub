/* El índice de los rompecabezas. De Stellar Game Hub (MIT). */
(function () {
  "use strict";

  var H = window.HubPuzzles;
  var ui = H.ui;
  var main = document.querySelector("main");

  function make(tag, props, children) {
    var node = Object.assign(document.createElement(tag), props || {});
    (children || []).forEach(function (child) { node.append(child); });
    return node;
  }
  function card(id) {
    return make("li", {}, [
      make("a", { href: "js/" + H.link(id) }, [
        make("img", { src: "hub/tableros/" + id + ".webp", alt: "", width: 240, height: 240, loading: "lazy" }),
        make("div", {}, [make("b", { textContent: H.name(id) }), make("span", { textContent: H.line(id) })]),
      ]),
    ]);
  }
  function section(title, ids, first) {
    return make("section", {}, [make("h2", { textContent: title }), make("ul", { className: first ? "grid first" : "grid" }, ids.map(card))]);
  }

  // Los que quedaron empezados, el último primero.
  function started() {
    return Object.keys(H.list).map(function (id) {
      try {
        var saved = JSON.parse(localStorage.getItem(H.saveKey(id)));
        return saved && saved.started ? { id: id, at: saved.at } : null;
      } catch { return null; }
    }).filter(Boolean).sort(function (a, b) { return b.at - a.at; }).slice(0, 3).map(function (it) { return it.id; });
  }

  function draw() {
    var open = started();
    main.replaceChildren(
      make("h1", { textContent: ui.title }),
      make("p", { className: "lead", textContent: ui.lead })
    );
    if (open.length) main.append(section(ui.resume, open));
    H.groups.forEach(function (g) { main.append(section(g[H.lang], g.ids, g.first)); });
    main.append(make("footer", {}, [make("a", { href: "LICENCE.txt", textContent: ui.by })]));
  }

  document.documentElement.lang = H.lang;
  document.title = H.lang === "es" ? "Rompecabezas de Simon Tatham" : "Simon Tatham's Puzzles";
  draw();
  // Al volver con el botón Atrás, la página puede salir de la memoria: se
  // rehace para mostrar lo que quedó empezado.
  addEventListener("pageshow", function (e) { if (e.persisted) draw(); });
})();
