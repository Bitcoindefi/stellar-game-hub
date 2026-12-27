/**
 * El sonido de un tráiler, con el mismo reloj que las fotos.
 *
 * Mientras se graba, el tiempo del juego lo mueve record.mjs, así que no se
 * puede grabar del parlante. `soundClock` corre dentro de la página antes que
 * el juego y le cambia `AudioContext` por uno que dibuja la onda sin tocarla
 * (OfflineAudioContext) y que avanza sólo hasta donde llegó el reloj del juego.
 * Los `<audio>` se bajan enteros y suenan adentro de ese mismo contexto. Lo que
 * se escucha es lo que el juego mandó a sonar, ni una muestra más.
 */

export const RATE = 48_000;

/** Dentro de la página. `most` es lo que puede durar la página abierta, en segundos. */
export function soundClock({ rate, most }) {
  const { OfflineAudioContext } = window;
  const native = { suspend: OfflineAudioContext.prototype.suspend, resume: OfflineAudioContext.prototype.resume };
  const CHUNK = 1024;
  const QUANTUM = 128 / rate;
  let raw = null;
  let mix = null;
  let since = 0;
  let line = null;
  /** Lo último que sonó, de a pedazos: todo desde `mark`, o sólo un rato si no se está grabando. */
  let chunks = [];
  let first = 0;
  let rolling = false;
  /** Lo que se está bajando o decodificando: con el reloj frenado llegaría tarde, así que antes de grabar se lo espera. */
  const loading = new Set();
  const track = (job) => {
    loading.add(job);
    job.then(() => loading.delete(job), () => loading.delete(job));
    return job;
  };

  function start() {
    if (raw) return raw;
    raw = new OfflineAudioContext(1, Math.round(most * rate), rate);
    mix = raw.createGain();
    const tap = raw.createScriptProcessor(CHUNK, 2, 1);
    tap.onaudioprocess = ({ inputBuffer }) => {
      chunks.push([inputBuffer.getChannelData(0).slice(), inputBuffer.getChannelData(1).slice()]);
      while (!rolling && chunks.length > 8) {
        chunks.shift();
        first++;
      }
    };
    mix.connect(tap);
    tap.connect(raw.destination);
    // Un nodo del juego puede preguntar por su contexto: que vea lo mismo que ve el juego.
    Object.defineProperties(raw, {
      destination: { get: () => mix, configurable: true },
      state: { get: () => "running", configurable: true },
      resume: { value: async () => {}, configurable: true },
      suspend: { value: async () => {}, configurable: true },
    });
    since = performance.now() / 1000;
    line = native.suspend.call(raw, QUANTUM);
    raw.startRendering();
    // Con el reloj suelto avanza solo; con el reloj frenado, cuando lo mueven.
    const loop = () => {
      catchUp();
      setTimeout(loop, 15);
    };
    setTimeout(loop, 15);
    return raw;
  }

  /** Lleva el sonido hasta la hora del juego, o hasta `extra` segundos más. */
  function catchUp(extra = 0) {
    if (!raw) return Promise.resolve();
    const goal = performance.now() / 1000 - since + extra;
    line = line.then(async () => {
      const at = Math.floor(goal / QUANTUM) * QUANTUM;
      if (at <= raw.currentTime + QUANTUM / 2) return;
      if (at > most - 1) throw new Error(`El sonido se quedó sin lugar: la página lleva ${most} s abierta.`);
      const there = native.suspend.call(raw, at);
      native.resume.call(raw);
      await there;
    });
    return line;
  }

  /** Lo que recibe el juego cuando pide un AudioContext: siempre el mismo por dentro, cada uno con su salida. */
  function Context() {
    start();
    const out = raw.createGain();
    out.connect(mix);
    let state = "running";
    const own = {
      get destination() {
        return out;
      },
      get state() {
        return state;
      },
      baseLatency: 0,
      outputLatency: 0,
      async resume() {
        state = "running";
        out.gain.value = 1;
      },
      async suspend() {
        state = "suspended";
        out.gain.value = 0;
      },
      async close() {
        state = "closed";
        out.disconnect();
      },
      decodeAudioData: (...args) => track(raw.decodeAudioData(...args)),
      createMediaElementSource(el) {
        el.out.disconnect();
        return el.out;
      },
      getOutputTimestamp: () => ({ contextTime: raw.currentTime, performanceTime: performance.now() }),
    };
    return new Proxy(raw, {
      get(target, key) {
        if (key === "raw") return raw;
        const from = key in own ? own : target;
        const value = Reflect.get(from, key, from);
        return typeof value === "function" ? value.bind(from) : value;
      },
      set: (target, key, value) => Reflect.set(target, key, value, target),
    });
  }

  /** Un `<audio>` que suena adentro del contexto. Lo que hacen los juegos con uno, y nada más. */
  class Sound extends EventTarget {
    constructor(src = "") {
      super();
      start();
      Object.assign(this, { paused: true, ended: false, loop: false, preload: "auto", readyState: 4, playbackRate: 1, duration: NaN, node: null, from: 0, at: 0, wants: 0 });
      this.out = raw.createGain();
      this.out.connect(mix);
      this.level = 1;
      this.silent = false;
      this.src = src;
    }
    get src() {
      return this.url;
    }
    set src(url) {
      this.url = url ? new URL(url, document.baseURI).href : "";
      this.stop();
      this.from = 0;
      this.file = null;
      if (!url) return;
      this.file = track(
        fetch(this.url)
          .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`HTTP ${r.status}`))))
          .then((bytes) => raw.decodeAudioData(bytes)),
      );
      this.file.then(
        (buffer) => {
          this.duration = buffer.duration;
          for (const type of ["loadedmetadata", "loadeddata", "canplay", "canplaythrough"]) this.tell(type);
        },
        () => this.tell("error"),
      );
    }
    get currentSrc() {
      return this.url;
    }
    get volume() {
      return this.level;
    }
    set volume(level) {
      this.level = level;
      this.out.gain.value = this.silent ? 0 : level;
    }
    get muted() {
      return this.silent;
    }
    set muted(silent) {
      this.silent = silent;
      this.volume = this.level;
    }
    get currentTime() {
      if (!this.node) return this.from;
      const played = this.from + (raw.currentTime - this.at) * this.playbackRate;
      return this.loop && this.duration ? played % this.duration : Math.min(played, this.duration);
    }
    set currentTime(seconds) {
      const playing = Boolean(this.node);
      this.stop();
      this.from = seconds;
      if (playing) this.play();
    }
    tell(type) {
      const event = new Event(type);
      this.dispatchEvent(event);
      this[`on${type}`]?.(event);
    }
    stop() {
      if (!this.node) return;
      this.from = this.currentTime;
      this.node.onended = null;
      this.node.stop();
      this.node = null;
    }
    async play() {
      this.paused = false;
      this.ended = false;
      const turn = ++this.wants;
      const buffer = await this.file;
      if (this.paused || turn !== this.wants || !buffer || this.node) return;
      const node = raw.createBufferSource();
      Object.assign(node, { buffer, loop: this.loop });
      node.playbackRate.value = this.playbackRate;
      node.connect(this.out);
      if (this.from >= buffer.duration) this.from = 0;
      node.start(0, this.from);
      node.onended = () => {
        this.node = null;
        this.from = 0;
        this.paused = this.ended = true;
        this.tell("ended");
      };
      this.at = raw.currentTime;
      this.node = node;
      this.tell("play");
      this.tell("playing");
    }
    pause() {
      if (this.paused) return;
      this.stop();
      this.paused = true;
      this.wants++;
      this.tell("pause");
    }
    load() {}
    canPlayType() {
      return "probably";
    }
    setAttribute(name, value) {
      if (name === "src" || name === "loop") this[name] = name === "loop" ? true : value;
    }
    removeAttribute() {}
    remove() {}
    cloneNode() {
      return Object.assign(new Sound(this.url), { loop: this.loop, volume: this.level });
    }
  }

  window.AudioContext = window.webkitAudioContext = Context;
  window.Audio = Sound;
  // `new GainNode(ctx)` y los demás quieren el contexto de verdad, no el del juego.
  for (const name of Object.getOwnPropertyNames(window)) {
    if (!name.endsWith("Node") || !(window[name]?.prototype instanceof AudioNode)) continue;
    window[name] = new Proxy(window[name], { construct: (Node, [context, ...rest], as) => Reflect.construct(Node, [context.raw ?? context, ...rest], as) });
  }

  window.__sound = {
    catchUp: () => catchUp(),
    /** Desde acá se guarda lo que suena. */
    async mark() {
      start();
      while (loading.size) await Promise.allSettled(loading);
      await catchUp();
      rolling = true;
      return Math.round((performance.now() / 1000 - since) * rate);
    },
    /** Lo que sonó desde la muestra `from`: dos canales intercalados, en base64. */
    async take(from) {
      const end = Math.round((performance.now() / 1000 - since) * rate);
      await catchUp((CHUNK * 3) / rate);
      rolling = false;
      const pcm = new Float32Array((end - from) * 2);
      for (let i = 0; i < end - from; i++) {
        const chunk = chunks[Math.floor((from + i) / CHUNK) - first];
        if (!chunk) continue;
        pcm[i * 2] = chunk[0][(from + i) % CHUNK];
        pcm[i * 2 + 1] = chunk[1][(from + i) % CHUNK];
      }
      const bytes = new Uint8Array(pcm.buffer);
      let text = "";
      for (let i = 0; i < bytes.length; i += 32_768) text += String.fromCharCode(...bytes.subarray(i, i + 32_768));
      return btoa(text);
    },
  };
}

/** Un wav de 32 bits con coma: lo que pase de 1 no se recorta acá, lo acomoda el montaje. */
export function wav(base64) {
  const data = Buffer.from(base64, "base64");
  const head = Buffer.alloc(44);
  head.write("RIFF", 0);
  head.writeUInt32LE(36 + data.length, 4);
  head.write("WAVEfmt ", 8);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(3, 20);
  head.writeUInt16LE(2, 22);
  head.writeUInt32LE(RATE, 24);
  head.writeUInt32LE(RATE * 8, 28);
  head.writeUInt16LE(8, 32);
  head.writeUInt16LE(32, 34);
  head.write("data", 36);
  head.writeUInt32LE(data.length, 40);
  return Buffer.concat([head, data]);
}
