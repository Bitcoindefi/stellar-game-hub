/**
 * Una partida con semilla: la que se anota jugada por jugada para que el hub y
 * el contrato la puedan volver a jugar (docs/verified-runs.md). No dibuja nada
 * ni habla con el hub: guarda qué se jugó, cuándo terminó y cómo se retoma.
 *
 * Usa el motor compartido (js/engine-2048.js). El modo clásico no pasa por acá:
 * sigue con el GameManager original.
 */
(function (window) {
  "use strict";

  const engine = window.SGH2048;

  function toBase64url(bytes) {
    let text = "";
    for (const byte of bytes) text += String.fromCharCode(byte);
    return window.btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function fromBase64url(text) {
    if (typeof text !== "string" || !/^[A-Za-z0-9_-]*$/.test(text)) throw new Error("base64url");
    const raw = window.atob(text.replace(/-/g, "+").replace(/_/g, "/"));
    return Uint8Array.from(raw, (c) => c.charCodeAt(0));
  }

  /** Una semilla para practicar: 32 bytes del navegador, sin valor para verificar. */
  function randomSeed() {
    const bytes = window.crypto.getRandomValues(new Uint8Array(32));
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  }

  class Run {
    /** `day` es null en una práctica: esa partida nunca se manda. */
    constructor(seed, day = null) {
      this.seed = seed;
      this.day = day;
      this.game = engine.create(seed);
      this.moves = [];
      /** Por qué terminó: null, "over" (sin movimientos), "stopped" (se plantó) o "limit". */
      this.end = null;
      /** Si el hub ya la recibió alguna vez. */
      this.sent = false;
    }

    get score() {
      return this.game.score;
    }

    get maxTile() {
      return 2 ** this.game.maxExponent;
    }

    /** Una jugada. Devuelve lo que pasó, para animarlo, o null si no movió nada. */
    move(direction) {
      if (this.end) return null;
      const step = engine.move(this.game, direction);
      if (!step) return null;
      this.moves.push(direction);
      if (this.game.over) this.end = "over";
      else if (this.moves.length >= engine.MAX_MOVES) this.end = "limit";
      return step;
    }

    /** Plantarse. Una partida sin jugadas no se puede verificar, así que no termina. */
    stop() {
      if (this.end || this.moves.length === 0) return false;
      this.end = "stopped";
      return true;
    }

    packed() {
      return engine.encodeMoves(this.moves);
    }

    /** Lo que recibe el hub (StellarHub.submitRun). */
    message() {
      return { day: this.day, moves: this.packed(), count: this.moves.length, score: this.score };
    }

    save() {
      return {
        seed: this.seed,
        day: this.day,
        moves: toBase64url(this.packed()),
        count: this.moves.length,
        stopped: this.end === "stopped",
        sent: this.sent,
      };
    }

    /**
     * La partida guardada, si es de esta misma semilla y de este mismo día. Se
     * vuelve a jugar entera: un guardado roto o tocado a mano se descarta.
     */
    static restore(saved, seed, day = null) {
      if (!saved || saved.seed !== seed || saved.day !== day) return null;
      try {
        const run = new Run(seed, day);
        for (const direction of engine.decodeMoves(fromBase64url(saved.moves), saved.count)) {
          if (!run.move(direction)) return null;
        }
        if (saved.stopped) run.stop();
        run.sent = saved.sent === true;
        return run;
      } catch {
        return null;
      }
    }
  }

  /**
   * Una partida ajena o propia para volver a verla. Comprueba al crearla que
   * todas las jugadas sean legales: tira un error si no.
   */
  class Playback {
    constructor(seed, bytes, count) {
      this.result = engine.replay(seed, bytes, count);
      this.seed = seed;
      this.moves = engine.decodeMoves(bytes, count);
      this.seek(0);
    }

    get done() {
      return this.at >= this.moves.length;
    }

    /** La jugada siguiente, o null al final. */
    next() {
      if (this.done) return null;
      return engine.move(this.game, this.moves[this.at++]);
    }

    /** Va a la jugada `n`. Para atrás se vuelve a jugar desde el principio: 8.000 jugadas son pocos milisegundos. */
    seek(n) {
      const target = Math.max(0, Math.min(n, this.moves.length));
      if (!this.game || target < this.at) {
        this.game = engine.create(this.seed);
        this.at = 0;
      }
      while (this.at < target) this.next();
    }
  }

  window.SGHRun = { Run, Playback, randomSeed, toBase64url, fromBase64url };
})(window);
