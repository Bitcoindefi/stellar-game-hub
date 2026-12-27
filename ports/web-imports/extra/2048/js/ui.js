/**
 * Todo lo que rodea al tablero: puntajes, nota, botones y la hoja que se abre
 * encima al terminar o al preguntar algo. No sabe de reglas ni de modos.
 */
(function (window) {
  "use strict";

  const { document } = window;
  const { t, locale } = window.SGHTexts;
  const { drawStrip } = window.SGHTape;

  const number = new Intl.NumberFormat(locale);
  const format = (n) => number.format(n);
  const byId = (id) => document.getElementById(id);

  const STRIP_ON_TICKET = { on: "#17393c", off: "#17393c" };

  /** Recién abierta, la hoja no toma toques: un doble toque en la anterior no aprieta un botón de ésta. */
  const SETTLE_MS = 350;

  /** Pone los textos del idioma elegido en lo que ya está en la página. */
  function translate() {
    document.documentElement.lang = window.SGHTexts.lang;
    document.title = t.documentTitle;
    for (const node of document.querySelectorAll("[data-text]")) node.textContent = t[node.dataset.text];
    for (const node of document.querySelectorAll("[data-label]")) node.setAttribute("aria-label", t[node.dataset.label]);
  }

  /** `kind`: "primary" para la acción principal; sin nada, un botón común. */
  function button({ label, onClick, kind = "", disabled = false }) {
    const node = document.createElement("button");
    node.type = "button";
    node.className = `button ${kind}`.trim();
    node.textContent = label;
    node.disabled = disabled;
    node.addEventListener("click", onClick);
    return node;
  }

  class Ui {
    constructor(reduced) {
      this.reduced = reduced;
      this.app = byId("app");
      this.score = byId("score");
      this.sheet = byId("sheet");
      this.sheetTimer = 0;
      this.arriving = 0;
      this.escape = null;
      this.shownMoves = [];
      translate();
    }

    setMode(mode) {
      this.app.dataset.mode = mode;
      for (const tab of byId("modes").children) tab.setAttribute("aria-pressed", String(tab.dataset.mode === mode));
      byId("moves-box").hidden = mode === "classic";
    }

    /** Un punto en la pestaña del desafío: hoy hay un tablero sin terminar. */
    setDailyPending(pending) {
      byId("modes").querySelector("[data-mode=daily]").classList.toggle("pending", pending);
    }

    /** `added`: lo que sumó esta jugada; sube como un número al lado del puntaje. */
    setScore(value, added = 0) {
      this.score.textContent = format(value);
      if (!(added > 0) || this.reduced() || !this.score.animate) return;
      const gain = document.createElement("span");
      gain.className = "gain";
      gain.setAttribute("aria-hidden", "true");
      gain.textContent = `+${format(added)}`;
      this.score.append(gain);
      gain.animate(
        [
          { transform: "translateY(0)", opacity: 1 },
          { transform: "translateY(-25%)", opacity: 1, offset: 0.6 },
          { transform: "translateY(-45%)", opacity: 0 },
        ],
        { duration: 650, easing: "ease-out" },
      ).onfinish = () => gain.remove();
    }

    setBest(label, value) {
      byId("best-label").textContent = label;
      byId("best").textContent = format(value);
    }

    setMoves(value) {
      byId("moves").textContent = format(value);
    }

    setNote(text) {
      const note = byId("note");
      if (note.textContent !== text) note.textContent = text;
    }

    /** Los botones de abajo. Devuelve los nodos, para habilitarlos o no. */
    setActions(actions) {
      const nodes = actions.map(button);
      byId("actions").replaceChildren(...nodes);
      return nodes;
    }

    setSound(on) {
      const node = byId("sound");
      node.classList.toggle("on", on);
      node.setAttribute("aria-label", on ? t.soundOn : t.soundOff);
      node.title = on ? t.soundOn : t.soundOff;
    }

    describeBoard(cells) {
      const rows = [0, 1, 2, 3].map((y) => {
        const values = [0, 1, 2, 3].map((x) => (cells[x * 4 + y] ? String(2 ** cells[x * 4 + y]) : t.empty));
        return t.boardRow(y + 1, values.join(", "));
      });
      byId("board").setAttribute("aria-label", `${t.board}. ${rows.join(". ")}`);
    }

    /** Las fichas a alcanzar: se encienden las que ya salieron en esta partida. */
    setGoals(exponent) {
      const reached = [];
      for (const goal of byId("goals").children) {
        const lit = exponent >= Number(goal.dataset.exponent);
        goal.classList.toggle("lit", lit);
        if (lit) reached.push(goal.textContent);
      }
      byId("goals").setAttribute("aria-label", t.goals(reached.join(", ")));
    }

    announce(text) {
      byId("announce").textContent = text;
    }

    get sheetOpen() {
      return !this.sheet.hidden || this.sheetTimer !== 0;
    }

    /**
     * Abre la hoja sobre el tablero. `delay` deja ver la última jugada antes de
     * taparla; mientras tanto ya cuenta como abierta y no entran más jugadas.
     * `stamp` es el sello del ticket. `escape`: qué hace la tecla Escape, si la
     * hoja se puede descartar.
     */
    openSheet({ title, stamp = "", good = false, score = null, facts = "", moves = [], lead = "", body = "", actions = [], delay = 0, escape = null }) {
      this.closeSheet();
      const open = () => {
        this.sheetTimer = 0;
        byId("sheet-title").textContent = title;
        byId("sheet-score").textContent = score === null ? "" : format(score);
        byId("sheet-facts").textContent = facts;
        this.stamp({ stamp, lead, body, good, quiet: true });
        byId("sheet-actions").replaceChildren(...actions.map(button));
        this.escape = escape;
        this.shownMoves = moves;
        this.sheet.classList.toggle("result", score !== null);
        this.sheet.hidden = false;
        this.sheet.classList.add("arriving");
        this.arriving = window.setTimeout(() => this.sheet.classList.remove("arriving"), SETTLE_MS);
        this.drawSheetStrip();
        this.announce([title, score === null ? "" : format(score), facts, lead, body].filter(Boolean).join(". "));
        // El foco va al título y no a un botón: quien venía jugando rápido no aprieta nada sin querer.
        byId("sheet-title").focus({ preventScroll: true });
      };
      if (delay > 0) this.sheetTimer = window.setTimeout(open, delay);
      else open();
    }

    /** El sello y su explicación. Cambian con la hoja abierta cuando la partida se verifica. */
    stamp({ stamp, lead, body, good = false, quiet = false }) {
      byId("sheet-stamp").textContent = stamp;
      byId("sheet-stamp").classList.toggle("good", good);
      byId("sheet-stamp").classList.toggle("pressed", good && !quiet);
      byId("sheet-lead").textContent = lead;
      byId("sheet-body").textContent = body;
      if (!quiet) this.announce([stamp, lead, body].join(". "));
    }

    closeSheet() {
      window.clearTimeout(this.sheetTimer);
      window.clearTimeout(this.arriving);
      this.sheetTimer = 0;
      this.escape = null;
      this.sheet.hidden = true;
      this.announce("");
    }

    drawSheetStrip() {
      const strip = byId("sheet-strip");
      strip.hidden = this.shownMoves.length === 0;
      if (!strip.hidden) drawStrip(strip, this.shownMoves, this.shownMoves.length, STRIP_ON_TICKET);
    }
  }

  window.SGHUi = { Ui, format, byId };
})(window);
