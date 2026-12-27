/**
 * Los sonidos: un roce al deslizar y un golpe de perforadora al fusionar, más
 * agudo cuanto más grande la ficha. Se arman con Web Audio, sin archivos, y no
 * existe ni el contexto de audio hasta que la persona toca o aprieta algo.
 */
(function (window) {
  "use strict";

  /** Una escala pentatónica: cualquier seguidilla de fusiones suena bien. */
  const SCALE = [0, 2, 4, 7, 9];
  const VOLUME = 0.16;

  class Sound {
    constructor(enabled) {
      this.enabled = enabled;
      this.context = null;
      this.noise = null;
    }

    /** Se llama en cada toque o tecla. Hasta que el navegador lo cuenta como un gesto, no crea nada. */
    unlock() {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!this.enabled || !Context || window.navigator.userActivation?.hasBeenActive === false) return;
      if (!this.context) {
        this.context = new Context();
        const buffer = this.context.createBuffer(1, this.context.sampleRate * 0.12, this.context.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        this.noise = buffer;
      }
      if (this.context.state === "suspended") this.context.resume().catch(() => {});
    }

    ready() {
      return this.enabled && this.context !== null && this.context.state === "running";
    }

    envelope(volume, at, length) {
      const gain = this.context.createGain();
      gain.gain.setValueAtTime(volume * VOLUME, at);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
      gain.connect(this.context.destination);
      return gain;
    }

    rustle(volume, frequency, length, delay = 0) {
      const at = this.context.currentTime + delay;
      const source = this.context.createBufferSource();
      const filter = this.context.createBiquadFilter();
      source.buffer = this.noise;
      filter.type = "bandpass";
      filter.frequency.value = frequency;
      filter.Q.value = 0.9;
      source.connect(filter).connect(this.envelope(volume, at, length));
      source.start(at);
      source.stop(at + length);
    }

    tone(step, volume, length, delay = 0) {
      const at = this.context.currentTime + delay;
      const source = this.context.createOscillator();
      source.type = "triangle";
      source.frequency.value = 196 * 2 ** ((12 * Math.floor(step / 5) + SCALE[step % 5]) / 12);
      source.connect(this.envelope(volume, at, length));
      source.start(at);
      source.stop(at + length);
    }

    /** Una jugada. `biggest`: el exponente de la fusión más grande, o 0. */
    move(biggest) {
      if (!this.ready()) return;
      this.rustle(0.35, 1500, 0.07);
      if (!biggest) return;
      this.rustle(0.8, 620, 0.05, 0.09);
      this.tone(Math.min(biggest, 14), 0.7, 0.16, 0.09);
    }

    /** El final: tres notas para arriba, o dos para abajo. */
    end(good) {
      if (!this.ready()) return;
      (good ? [5, 7, 9] : [4, 1]).forEach((step, i) => this.tone(step, 0.7, 0.3, 0.12 * i));
    }
  }

  window.SGHSound = Sound;
})(window);
