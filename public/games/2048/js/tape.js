/**
 * La cinta perforada: las jugadas tal como se guardan. Cada una es un agujero
 * en una de cuatro pistas (izquierda, arriba, abajo, derecha) y cada cuatro
 * jugadas, que son un byte de lo que se manda a verificar, una línea.
 */
(function (window) {
  "use strict";

  const PAPER = "#efdfb8";
  const PRINT = "#cdb987";
  const HOLE = "#0b2023";
  const RAIL = "#102d30";
  const HEAD = "#17393c";
  const HEAD_MARK = "#6f9893";
  const HEAD_LIT = "#ffc93c";

  /** Largo de una jugada sobre la cinta, en px. */
  const PITCH = 12;
  const HEAD_SIZE = 26;
  const ADVANCE_MS = 130;

  /** Lo más angosta que puede ser una marca de la tira, en px. */
  const MIN_MARK = 1.1;

  /** En qué pista va cada dirección (0 arriba, 1 derecha, 2 abajo, 3 izquierda). */
  const TRACK = { vertical: [1, 3, 2, 0], horizontal: [0, 2, 3, 1] };

  /** Prepara el canvas para la densidad de la pantalla y devuelve su tamaño en px de CSS. */
  function fit(canvas, context) {
    const ratio = Math.min(window.devicePixelRatio || 1, 3);
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const w = Math.round(width * ratio);
    const h = Math.round(height * ratio);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    return { width, height };
  }

  function arrow(context, x, y, size, direction) {
    context.save();
    context.translate(x, y);
    context.rotate((direction * Math.PI) / 2);
    context.beginPath();
    context.moveTo(0, -size);
    context.lineTo(size, size * 0.7);
    context.lineTo(-size, size * 0.7);
    context.closePath();
    context.fill();
    context.restore();
  }

  class Tape {
    constructor(canvas, reduced) {
      this.canvas = canvas;
      this.context = canvas.getContext ? canvas.getContext("2d") : null;
      this.reduced = reduced;
      this.moves = [];
      this.at = 0;
      this.shown = 0;
      this.frame = 0;
    }

    /** `at`: cuántas jugadas hay perforadas. `glide`: avanza con un desliz corto. */
    set(moves, at, glide = false) {
      this.moves = moves;
      const step = at - this.shown;
      this.at = at;
      window.cancelAnimationFrame(this.frame);
      if (!glide || this.reduced() || step !== 1) {
        this.shown = at;
        this.draw();
        return;
      }
      const from = this.shown;
      const start = window.performance.now();
      const tick = (now) => {
        const progress = Math.min(1, Math.max(0, (now - start) / ADVANCE_MS));
        this.shown = from + step * (1 - (1 - progress) ** 3);
        this.draw();
        if (progress < 1) this.frame = window.requestAnimationFrame(tick);
      };
      this.frame = window.requestAnimationFrame(tick);
    }

    draw() {
      const context = this.context;
      if (!context || !this.canvas.clientWidth) return;
      const { width, height } = fit(this.canvas, context);
      const vertical = height > width;
      const length = vertical ? height : width;
      const across = vertical ? width : height;
      const tracks = vertical ? TRACK.vertical : TRACK.horizontal;
      const margin = across * 0.12;
      const lane = (across - margin * 2) / 4;
      const holeLong = PITCH * 0.52;
      const holeWide = Math.min(lane * 0.62, 15);

      // Todo se calcula como distancia desde el cabezal; acá se pasa a x e y.
      const box = (from, size, side, wide) => {
        if (vertical) context.fillRect(side, HEAD_SIZE + from, wide, size);
        else context.fillRect(length - HEAD_SIZE - from - size, side, size, wide);
      };

      // El riel por donde va a correr la cinta, para que se entienda aun vacío.
      context.fillStyle = RAIL;
      box(0, length - HEAD_SIZE, 0, across);

      context.fillStyle = PAPER;
      const paperEnd = this.shown * PITCH + PITCH;
      box(0, Math.min(length - HEAD_SIZE, paperEnd), 0, across);

      const visible = Math.ceil((length - HEAD_SIZE) / PITCH) + 2;
      const last = Math.min(this.at, this.moves.length);
      for (let i = last - 1; i >= Math.max(0, last - visible); i--) {
        const from = (this.shown - i - 1) * PITCH + (PITCH - holeLong) / 2 + 2;
        context.fillStyle = PRINT;
        if (i % 4 === 0) box(from + holeLong + (PITCH - holeLong) / 2 - 0.5, 1, 0, across);
        for (let track = 0; track < 4; track++) {
          const center = margin + lane * (track + 0.5);
          if (track === tracks[this.moves[i]]) {
            context.fillStyle = HOLE;
            box(from, holeLong, center - holeWide / 2, holeWide);
            context.fillStyle = PRINT;
          } else box(from + holeLong / 2 - 1, 2, center - 1, 2);
        }
      }

      // El cabezal tapa la jugada que recién se perfora.
      context.fillStyle = HEAD;
      if (vertical) context.fillRect(0, 0, across, HEAD_SIZE);
      else context.fillRect(length - HEAD_SIZE, 0, HEAD_SIZE, across);
      const lit = last > 0 ? this.moves[last - 1] : -1;
      for (let direction = 0; direction < 4; direction++) {
        const center = margin + lane * (tracks[direction] + 0.5);
        context.fillStyle = direction === lit ? HEAD_LIT : HEAD_MARK;
        const size = Math.min(lane * 0.28, 5);
        if (vertical) arrow(context, center, HEAD_SIZE / 2, size, direction);
        else arrow(context, length - HEAD_SIZE / 2, center, size, direction);
      }
    }
  }

  /**
   * La partida entera en una tira: cada jugada, una marca en su pista. Con
   * `at`, lo que falta queda apagado: es la barra de avance de la repetición.
   */
  function drawStrip(canvas, moves, at = moves.length, colors = { on: "#efdfb8", off: "#3d6264" }) {
    const context = canvas.getContext ? canvas.getContext("2d") : null;
    if (!context || !canvas.clientWidth || moves.length === 0) return;
    const { width, height } = fit(canvas, context);
    const each = width / moves.length;
    const lane = height / 4;
    const mark = (index, track, size) => {
      context.fillStyle = index < at ? colors.on : colors.off;
      context.fillRect(index * each, track * lane + lane * 0.14, size, lane * 0.72);
    };
    if (each >= MIN_MARK) {
      moves.forEach((move, i) => mark(i, TRACK.horizontal[move], Math.min(each * 0.72, 14)));
      return;
    }
    // No entran una por una: cada columna junta varias, y es más fuerte la pista que más se usó.
    const group = Math.ceil(MIN_MARK / each);
    for (let i = 0; i < moves.length; i += group) {
      const uses = [0, 0, 0, 0];
      const slice = moves.slice(i, i + group);
      for (const move of slice) uses[TRACK.horizontal[move]]++;
      uses.forEach((n, track) => {
        context.globalAlpha = n / slice.length;
        mark(i, track, group * each * 0.8);
      });
    }
    context.globalAlpha = 1;
  }

  window.SGHTape = { Tape, drawStrip };
})(window);
