/**
 * El tablero en pantalla. Reemplaza al HTMLActuator original: en vez de
 * rehacer todas las fichas en cada jugada, mueve las que ya están, así una
 * jugada rápida corta la animación anterior sin saltos.
 *
 * Una celda es `x * 4 + y` (x columna, y fila), como en el motor. Las fichas se
 * guardan por exponente: 1 es el 2, 11 es el 2048.
 */
(function (window) {
  "use strict";

  const { document } = window;
  const SIZE = 4;
  const CELLS = SIZE * SIZE;

  /** Tiempos en ms, a velocidad normal. */
  const SLIDE = 110;
  const POP = 170;
  const APPEAR = 150;

  /** El paso de una celda a otra, en % del ancho de la ficha (ficha + separación). */
  const STEP = 110;

  const place = (cell) => `translate(${Math.floor(cell / SIZE) * STEP}%, ${(cell % SIZE) * STEP}%)`;

  /**
   * La fila de perforaciones de la ficha: su exponente en binario, como en una
   * tarjeta perforada. 2048 es 2 a la 11, y 11 es 1011.
   */
  function punches(exponent) {
    const row = document.createElement("span");
    row.className = "punches";
    for (const bit of exponent.toString(2).padStart(4, "0")) {
      const hole = document.createElement("i");
      if (bit === "1") hole.className = "on";
      row.append(hole);
    }
    return row;
  }

  function createTile(cell, exponent) {
    const tile = document.createElement("div");
    const card = document.createElement("div");
    const number = document.createElement("span");
    const value = String(2 ** exponent);
    tile.className = "tile";
    tile.style.transform = place(cell);
    card.className = "card";
    card.dataset.exponent = String(Math.min(exponent, 14));
    card.dataset.digits = String(value.length);
    number.className = "number";
    number.textContent = value;
    card.append(number, punches(exponent));
    tile.append(card);
    return tile;
  }

  class Board {
    /** `root` tiene adentro `.tiles` y `.chads`. `reduced()` dice si se pidió menos movimiento. */
    constructor(root, reduced) {
      this.tiles = root.querySelector(".tiles");
      this.chads = root.querySelector(".chads");
      this.reduced = reduced;
      this.nodes = new Array(CELLS).fill(null);
      this.leaving = [];
      this.animations = [];
      this.timer = 0;
    }

    /** Muestra un tablero de una, sin deslizar. `appear`: las fichas entran, como al empezar. */
    show(cells, appear = false) {
      this.settle();
      this.tiles.replaceChildren();
      this.nodes = Array.from({ length: CELLS }, (_, cell) => {
        if (!cells[cell]) return null;
        const tile = createTile(cell, cells[cell]);
        this.tiles.append(tile);
        if (appear) this.appear(tile, 0, 1);
        return tile;
      });
    }

    /**
     * Anima una jugada: `slides`, `merges` y `spawn` del motor. `pace` acorta los
     * tiempos (1 normal, 0.5 el doble de rápido) para las repeticiones.
     */
    play(step, pace = 1) {
      this.settle();
      const before = this.nodes;
      const slide = this.reduced() ? 0 : SLIDE * pace;
      this.nodes = new Array(CELLS).fill(null);

      const merged = new Set(step.merges.map((m) => m.cell));
      for (const { from, to } of step.slides) {
        const tile = before[from];
        if (!tile) continue;
        tile.style.transform = place(to);
        if (from !== to) this.animate(tile, [{ transform: place(from) }, { transform: place(to) }], { duration: slide, easing: "cubic-bezier(0.3, 0.1, 0.3, 1)" });
        if (merged.has(to)) this.leaving.push(tile);
        else this.nodes[to] = tile;
      }

      for (const { cell, exponent } of step.merges) {
        const tile = createTile(cell, exponent);
        this.tiles.append(tile);
        this.nodes[cell] = tile;
        this.pop(tile, slide, pace);
        if (exponent >= 6 && pace === 1) this.throwChads(cell, exponent, slide);
      }

      if (step.spawn) {
        const tile = createTile(step.spawn.cell, step.spawn.exponent);
        this.tiles.append(tile);
        this.nodes[step.spawn.cell] = tile;
        this.appear(tile, slide * 0.8, pace);
      }

      if (slide > 0) this.timer = window.setTimeout(() => this.clearLeaving(), slide);
      else this.clearLeaving();
    }

    /** Termina de golpe lo que se esté moviendo: cada ficha queda en su lugar final. */
    settle() {
      window.clearTimeout(this.timer);
      for (const animation of this.animations) animation.cancel();
      this.animations = [];
      this.clearLeaving();
    }

    clearLeaving() {
      for (const tile of this.leaving) tile.remove();
      this.leaving = [];
    }

    animate(node, frames, options) {
      if (!node.animate || !(options.duration > 0)) return;
      this.animations.push(node.animate(frames, { fill: "backwards", ...options }));
    }

    /** La ficha nueva de una fusión: espera escondida a que lleguen las dos y salta. */
    pop(tile, delay, pace) {
      if (this.reduced()) return;
      this.animate(tile, [{ opacity: 0 }, { opacity: 1 }], { duration: 1, delay });
      this.animate(
        tile.firstChild,
        [{ transform: "scale(0.92)" }, { transform: "scale(1.12)", offset: 0.4 }, { transform: "scale(1)" }],
        { duration: POP * pace, delay, easing: "ease-out" },
      );
    }

    /** La ficha que aparece en cada jugada. Con menos movimiento, sólo se aclara. */
    appear(tile, delay, pace) {
      const frames = this.reduced()
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [{ opacity: 0, transform: "scale(0.5)" }, { opacity: 1, transform: "scale(1)" }];
      this.animate(tile.firstChild, frames, { duration: APPEAR * pace, delay, easing: "cubic-bezier(0.2, 0.8, 0.3, 1)" });
    }

    /** Los papelitos que saltan al perforar una ficha grande. */
    throwChads(cell, exponent, delay) {
      if (this.reduced() || !this.chads.animate) return;
      const count = exponent >= 11 ? 28 : exponent;
      for (let i = 0; i < count; i++) {
        const holder = document.createElement("div");
        const chad = document.createElement("i");
        holder.className = "chad";
        holder.style.transform = place(cell);
        chad.dataset.exponent = String(Math.min(exponent, 14));
        holder.append(chad);
        this.chads.append(holder);
        const side = (i / (count - 1)) * 2 - 1;
        const x = side * (90 + Math.random() * 130);
        const up = 60 + Math.random() * 120;
        const turn = (Math.random() - 0.5) * 540;
        const flight = chad.animate(
          [
            { transform: "translate(0, 0) rotate(0)", opacity: 1, easing: "cubic-bezier(0.2, 0.7, 0.5, 1)" },
            { transform: `translate(${x * 0.6}%, ${-up * 2}%) rotate(${turn / 2}deg)`, opacity: 1, offset: 0.35, easing: "cubic-bezier(0.5, 0, 0.8, 0.5)" },
            { transform: `translate(${x}%, ${420 + Math.random() * 200}%) rotate(${turn}deg)`, opacity: 0 },
          ],
          { duration: 620 + Math.random() * 200, delay, fill: "backwards" },
        );
        flight.onfinish = () => holder.remove();
      }
    }
  }

  window.SGHBoard = Board;
})(window);
