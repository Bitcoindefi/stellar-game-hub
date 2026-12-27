/**
 * Teclado y dedo. Reemplaza al KeyboardInputManager original: responde apenas
 * el dedo se corrió lo suficiente, sin esperar a que se levante, y escucha en
 * toda la pantalla, no sólo sobre el tablero. Las teclas son las del original.
 */
(function (window) {
  "use strict";

  const { document } = window;

  /** 0 arriba, 1 derecha, 2 abajo, 3 izquierda. Flechas, WASD y las de Vim. */
  const KEYS = {
    arrowup: 0, arrowright: 1, arrowdown: 2, arrowleft: 3,
    w: 0, d: 1, s: 2, a: 3,
    k: 0, l: 1, j: 2, h: 3,
  };

  /** Cuánto tiene que correrse el dedo, en px, para contar como jugada. */
  const SWIPE = 22;
  /** Con una tecla apretada, una jugada cada tanto: que se pueda seguir con la vista. */
  const REPEAT_MS = 130;

  const CONTROL = "button, a, input, [role=dialog]";

  /** `handlers`: move(dirección), restart(), toggle(), escape() y gesture(), que avisa de cualquier toque o tecla. */
  function listen(handlers) {
    let lastKeyMove = 0;

    document.addEventListener("keydown", (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      handlers.gesture();
      const key = event.key.toLowerCase();
      // La barra de avance de la repetición usa las flechas para lo suyo.
      if (event.target instanceof window.HTMLInputElement) return;
      if (key in KEYS) {
        event.preventDefault();
        if (event.repeat && event.timeStamp - lastKeyMove < REPEAT_MS) return;
        lastKeyMove = event.timeStamp;
        // Al volver a jugar, el marco del foco no queda sobre el último botón. Tab sigue desde ahí.
        if (event.target instanceof window.HTMLButtonElement) event.target.blur();
        handlers.move(KEYS[key]);
      } else if (key === "r" && !event.repeat) handlers.restart();
      else if (key === "escape") handlers.escape();
      else if (key === " " && !event.target.closest?.(CONTROL)) {
        event.preventDefault();
        handlers.toggle();
      }
    });

    let start = null;
    document.addEventListener("pointerdown", (event) => {
      handlers.gesture();
      start = event.isPrimary && !event.target.closest?.(CONTROL) ? { id: event.pointerId, x: event.clientX, y: event.clientY } : null;
    });
    document.addEventListener("pointermove", (event) => {
      if (!start || event.pointerId !== start.id) return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE) return;
      start = null; // Una jugada por gesto.
      handlers.move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0);
    });
    for (const type of ["pointerup", "pointercancel"]) {
      document.addEventListener(type, () => {
        // Con el dedo, el navegador recién habilita el sonido al levantarlo.
        handlers.gesture();
        start = null;
      });
    }
  }

  window.SGHInput = { listen };
})(window);
