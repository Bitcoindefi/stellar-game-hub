/*
 * Apagón: the drawing, the input, the sound and the talk with the hub. The
 * rules live in rules.js and know nothing about any of this.
 *
 * It is also the starter that Stellar Game Hub gives to people who make a game
 * with an agent. Keep the structure, change the game.
 */
(function () {
  "use strict";

  const rules = window.LightsOut;
  const $ = (id) => document.getElementById(id);
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* ---------- Texts. The hub says the language of its page in ?lang= ---------- */

  const TEXTS = {
    es: {
      presses: "Toques", goal: "Meta", building: "Edificio", points: "Puntos", move: "Jugada",
      restart: "De nuevo", next: "Otro edificio", again: "Otra cuadra", watch: "Verla otra vez", sound: "Sonido",
      windows: "Ventanas del edificio",
      window: (floor, n, on) => `Piso ${floor}, ventana ${n}: ${on ? "prendida" : "apagada"}`,
      hints: [
        "Tocá una ventana: cambia ella y las de al lado. Apagá todo para ver las estrellas.",
        "La meta es la menor cantidad de toques posible. Cada uno de más resta un punto.",
        "El orden da igual. Importa cuáles tocás.",
        "Tocar dos veces la misma es como no tocarla.",
        "En el cuarto hay alguien esperando para usar el telescopio.",
        "Probá de arriba hacia abajo: cada fila se arregla desde la de abajo.",
        "Acá nadie se quiere ir a dormir.",
        "El último de la cuadra. Es bravo.",
      ],
      daily: "Tu edificio de hoy. No hay otro igual: apagalo con la menor cantidad de toques.",
      perfect: "¡Justo! No se puede con menos.",
      solved: (n, par) => `Apagado con ${n} toques. Se podía con ${par}.`,
      block: (total, best) => `Cuadra a oscuras: ${total} puntos de 800. ${total >= best ? "Es tu récord." : `Tu récord es ${best}.`}`,
      tooMany: "Van 100 toques y sigue prendido. Empezá de nuevo este edificio.",
      replay: "Así se jugó esta partida.",
      verified: (n) => `Un contrato de Stellar jugó tu partida de nuevo: ${n} puntos.`,
      simulated: (n) => `Modo de prueba, sin contrato: ${n} puntos.`,
    },
    en: {
      presses: "Presses", goal: "Goal", building: "Building", points: "Points", move: "Move",
      restart: "Start over", next: "Next building", again: "Another block", watch: "Watch again", sound: "Sound",
      windows: "Windows of the building",
      window: (floor, n, on) => `Floor ${floor}, window ${n}: ${on ? "on" : "off"}`,
      hints: [
        "Press a window: it changes, and so do the ones next to it. Turn everything off to see the stars.",
        "The goal is the fewest presses possible. Each extra one takes a point away.",
        "The order doesn't matter. Which ones you press does.",
        "Pressing the same one twice is like not pressing it.",
        "Someone on the fourth floor is waiting to use the telescope.",
        "Try from top to bottom: each row gets fixed from the one below.",
        "Nobody here wants to go to sleep.",
        "The last one on the block. It's a tough one.",
      ],
      daily: "Your building for today. There's no other like it: turn it off with the fewest presses.",
      perfect: "Exactly right! It can't be done with fewer.",
      solved: (n, par) => `Dark after ${n} presses. It could be done with ${par}.`,
      block: (total, best) => `The whole block is dark: ${total} points out of 800. ${total >= best ? "That's your best." : `Your best is ${best}.`}`,
      tooMany: "That's 100 presses and it's still on. Start this building over.",
      replay: "This is how this run was played.",
      verified: (n) => `A Stellar contract played your run again: ${n} points.`,
      simulated: (n) => `Test mode, no contract: ${n} points.`,
    },
  };
  const asked = new URLSearchParams(location.search).get("lang") || navigator.language || "en";
  const lang = asked.toLowerCase().startsWith("es") ? "es" : "en";
  const t = TEXTS[lang];
  document.documentElement.lang = lang;
  for (const node of document.querySelectorAll("[data-text]")) node.textContent = t[node.dataset.text];

  /* ---------- What is saved. A browser may refuse, and the game goes on ---------- */

  const saved = {
    get(key, fallback) {
      try {
        return JSON.parse(localStorage.getItem(`apagon:${key}`)) ?? fallback;
      } catch {
        return fallback;
      }
    },
    set(key, value) {
      try {
        localStorage.setItem(`apagon:${key}`, JSON.stringify(value));
      } catch {
        /* Nothing to do: it lasts as long as the tab. */
      }
    },
  };

  /* ---------- Sound: made here, so there are no files to load ---------- */

  let audio = null;
  let soundOn = saved.get("sound", true);

  /** Browsers only allow sound after the first press. */
  function wakeAudio() {
    if (!soundOn) return;
    audio ??= window.AudioContext ? new AudioContext() : null;
    if (audio && audio.state === "suspended") audio.resume();
  }

  function note(frequency, at, length, volume, type = "triangle") {
    if (!audio || !soundOn) return;
    const start = audio.currentTime + at;
    const oscillator = new OscillatorNode(audio, { type, frequency });
    const gain = new GainNode(audio, { gain: 0 });
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(start);
    oscillator.stop(start + length);
  }
  /** A switch: high when most windows turn on, low when they turn off. */
  function click(turnedOn, turnedOff) {
    note(1900, 0, 0.03, 0.05, "square");
    for (let i = 0; i < turnedOff; i++) note(330 - i * 28, 0.03 + i * 0.045, 0.16, 0.12);
    for (let i = 0; i < turnedOn; i++) note(520 + i * 60, 0.03 + i * 0.045, 0.14, 0.09);
  }
  const lullaby = () => [392, 494, 587, 784, 988].forEach((f, i) => note(f, 0.25 + i * 0.13, 1.4, 0.11, "sine"));

  /* ---------- Pressing ---------- */

  let lifted = -Infinity;
  for (const type of ["pointerup", "pointercancel"]) {
    document.addEventListener(type, (event) => (lifted = event.timeStamp), true);
  }

  /**
   * Answers when the finger lands, not when it lifts: it feels quicker. The click that follows
   * the same touch is skipped. A keyboard or a screen reader only sends the click, and it counts.
   */
  function onPress(button, action) {
    button.addEventListener("pointerdown", (event) => {
      if (event.isPrimary && event.button === 0) action();
    });
    button.addEventListener("click", (event) => {
      if (event.detail === 0 || event.timeStamp - lifted > 500) action();
    });
  }

  /* ---------- The building ---------- */

  // What there is behind each window. Shapes of 40 by 42, seen against the light.
  const HOMES = [
    "M12 42c0-9 2-13 6-14l-1-7 4 3h3l4-3-1 7c3 2 4 6 4 14zM32 42c6-3 6-11 1-14l2-1c6 4 6 13 0 15z",
    "M14 42l-1-9h14l-1 9zM20 33c-8-2-10-9-9-14 6 1 9 6 9 14 0-8 3-13 9-14 1 5-1 12-9 14-2-6-2-13 0-20 2 7 2 14 0 20z",
    "M19 0h2v11h-2zM10 21c0-7 4-10 10-10s10 3 10 10z",
    "M20 13a7 7 0 1 1 0 14 7 7 0 0 1 0-14zM7 42c0-9 5-13 13-13s13 4 13 13z",
    "M0 0h15c0 13-4 23-15 29zM40 0H25c0 13 4 23 15 29z",
    "M4 42V27h5v15zM10 42V23h4v19zM15 42V29h6v13zM22 42l5-16 4 1-4 15zM0 17h40v2H0zM6 17V8h9v9zM27 17c0-7 7-7 7 0z",
    "M0 3h40v2H0zM0 9h40v2H0zM0 15h40v2H0zM0 21h40v2H0z",
    "M11 42V30l2-4v-7h4v7l2 4v12zM24 42v-2h3v-6c-3 0-4-3-4-8h10c0 5-1 8-4 8v6h3v2z",
    "M8 22l21-9 2 5-21 9zM18 25h3l7 17h-3l-5-13-5 13h-3z",
    "",
  ];
  const LAMPS = ["#ffd34d", "#ffc163", "#ffe08a", "#ffd34d", "#f7b04a", "#a6dbe6"];

  const windows = Array.from({ length: rules.CELLS }, (_, cell) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "window";
    button.tabIndex = cell === 12 ? 0 : -1;
    onPress(button, () => press(cell));
    $("windows").append(button);
    return button;
  });
  $("windows").setAttribute("aria-label", t.windows);
  $("sign").innerHTML = [..."APAGÓN"].map((letter) => `<b>${letter}</b>`).join("");

  /** New neighbours: which shape and which lamp each window has. */
  function furnish() {
    // Dealt like cards, so no shape shows up more than the others.
    const deck = windows.map((_, i) => HOMES[i % HOMES.length]);
    for (const button of windows) {
      const [home] = deck.splice(Math.floor(Math.random() * deck.length), 1);
      button.innerHTML = `<svg viewBox="0 0 40 42" preserveAspectRatio="none" aria-hidden="true"><path d="${home}"/></svg>`;
      button.style.setProperty("--lamp", LAMPS[Math.floor(Math.random() * LAMPS.length)]);
    }
  }

  /* ---------- State ---------- */

  /** Shortest solution of each building of the block: one press, then two... */
  const BLOCK = [1, 2, 3, 4, 5, 6, 8, 10];

  let mode = "block"; // "block", "daily" or "replay"
  let game = null;
  let origin = null; // the cells that make this board, to start it over
  let building = 0;
  let total = 0;
  let today = null; // { day, seed, closesAt }
  let run = null; // the replay: { cells, at, timer, paused }

  /** A board whose shortest solution has exactly `par` presses. */
  function boardOf(par) {
    if (par === 1) return 1 << 12;
    for (;;) {
      let cells = 0;
      while (rules.countBits(cells) < par) cells |= 1 << Math.floor(Math.random() * rules.CELLS);
      if (rules.start(cells).par === par) return cells;
    }
  }

  function open(cells, message) {
    origin = cells;
    game = rules.start(cells);
    furnish();
    say(message);
    draw();
  }

  function startBlock() {
    mode = "block";
    building = 0;
    total = 0;
    open(boardOf(BLOCK[0]), t.hints[0]);
  }

  function startDaily(daily) {
    mode = "daily";
    today = daily;
    open(rules.create(daily.seed).solution, t.daily);
  }

  function press(cell) {
    focusOn(cell);
    if (mode === "replay" || !play(cell)) return;
    if (game.lights === 0) finish();
    else if (game.moves.length >= rules.MAX_MOVES) say(t.tooMany);
  }

  /** Presses a window and shows it. The ones next to it follow a moment later. */
  function play(cell) {
    const before = game.lights;
    if (!rules.move(game, cell)) return false;
    const flipped = rules.flips(cell);
    windows.forEach((button, i) => button.style.setProperty("--wait", i !== cell && (flipped >> i) & 1 ? "0.06s" : "0s"));
    windows[cell].classList.remove("pressed");
    void windows[cell].offsetWidth; // starts the animation again
    windows[cell].classList.add("pressed");
    const on = rules.countBits(game.lights & ~before);
    click(on, rules.countBits(flipped) - on);
    draw();
    return true;
  }

  function finish() {
    const points = rules.score(game);
    const count = game.moves.length;
    lullaby();
    sky.wish();
    if (count === game.par) hub("achievement", "perfect");
    let message = count === game.par ? t.perfect : t.solved(count, game.par);
    if (mode === "daily") {
      hub("achievement", "daily");
      // The whole run, one byte per press. The contract plays it again and works out the points.
      hub("submitRun", { day: today.day, moves: Uint8Array.from(game.moves), count, score: points });
    } else {
      total += points;
      hub("score", total);
      hub("achievement", "first-dark");
      if (building === BLOCK.length - 1) {
        const best = Math.max(total, saved.get("best", 0));
        saved.set("best", best);
        message = t.block(total, best);
        hub("achievement", "block");
        hub("gameOver", total);
      }
    }
    say(message);
    draw();
    // A moment later: right after this, the browser gives the focus to the window that was pressed.
    if (!$("next").hidden) setTimeout(() => $("next").focus({ preventScroll: true }));
  }

  function next() {
    if (building === BLOCK.length - 1) return startBlock();
    building++;
    open(boardOf(BLOCK[building]), t.hints[building]);
    focusOn(12);
  }

  function restart() {
    if (mode === "replay") return startReplay(run.source);
    // A building that already counted is not played twice.
    if (mode === "block" && game.lights === 0) return;
    game = rules.start(origin);
    say(mode === "daily" ? t.daily : t.hints[building]);
    draw();
  }

  /* ---------- Watching a run ---------- */

  function startReplay(source) {
    clearTimeout(run?.timer);
    mode = "replay";
    const cells = Array.from(atob(source.moves.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
    run = { source, cells: cells.slice(0, source.count), at: 0, paused: false, timer: 0 };
    open(rules.create(source.seed).solution, t.replay);
    run.timer = setTimeout(step, 900);
  }

  function step() {
    if (run.paused || document.hidden) {
      run.timer = setTimeout(step, 300);
      return;
    }
    if (run.at >= run.cells.length || !play(run.cells[run.at++])) return;
    if (game.lights === 0) {
      lullaby();
      sky.wish();
      say(game.moves.length === game.par ? t.perfect : t.solved(game.moves.length, game.par));
      draw();
    } else {
      run.timer = setTimeout(step, 650);
    }
  }

  /* ---------- Drawing ---------- */

  function say(message) {
    $("message").textContent = message;
  }

  function draw() {
    const count = game.moves.length;
    const solved = game.lights === 0;
    const lit = rules.countBits(game.lights);
    windows.forEach((button, cell) => {
      const on = (game.lights >> cell) & 1;
      button.classList.toggle("on", Boolean(on));
      button.setAttribute("aria-label", t.window(rules.SIZE - Math.floor(cell / rules.SIZE), (cell % rules.SIZE) + 1, on));
    });
    document.documentElement.style.setProperty("--night", String(1 - lit / rules.CELLS));
    document.body.classList.toggle("solved", solved);
    document.body.classList.toggle("replaying", mode === "replay");
    sky.set(1 - lit / rules.CELLS);

    $("presses").textContent = count;
    $("goal").textContent = game.par;
    $("third-label").textContent = mode === "block" ? t.building : t.points;
    $("third").textContent = mode === "block" ? `${building + 1}/${BLOCK.length}` : solved ? rules.score(game) : rules.PERFECT - Math.max(0, count - game.par);
    $("next").hidden = !(mode === "block" && solved);
    $("next").textContent = building === BLOCK.length - 1 ? t.again : t.next;
    $("restart").textContent = mode === "replay" ? t.watch : t.restart;
    $("restart").hidden = mode === "block" && solved;
  }

  /** Stars, moon and the city behind. The darker the building, the more stars. */
  const sky = (() => {
    const canvas = $("sky");
    const ink = canvas.getContext("2d");
    const random = (() => {
      let n = 20261228; // always the same sky
      return () => (n = (Math.imul(n, 48271) >>> 0) % 2147483647) / 2147483647;
    })();
    const stars = Array.from({ length: 260 }, (_, i) => ({ x: random(), y: random() ** 1.4, size: 0.5 + random() ** 4 * 2, from: i / 290, beat: random() * 6.3 }));
    const city = Array.from({ length: 26 }, () => ({ height: 0.1 + random() * 0.26, lamp: random(), at: random() }));
    let night = 0;
    let target = 0;
    let falling = 0; // when the shooting star started
    let frame = 0;
    let width = 0;
    let height = 0;

    function resize() {
      const scale = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      ink.setTransform(scale, 0, 0, scale, 0, 0);
      paint(performance.now());
    }

    function paint(now) {
      ink.fillStyle = "#121731";
      ink.fillRect(0, 0, width, height);
      ink.fillStyle = "#fdf3dd";
      for (const star of stars) {
        const seen = Math.min(1, Math.max(0, (night - star.from) * 9));
        if (seen === 0) continue;
        ink.globalAlpha = seen * (calm.matches ? 0.85 : 0.7 + 0.3 * Math.sin(now / 700 + star.beat));
        ink.beginPath();
        ink.arc(star.x * width, star.y * height * 0.86, star.size, 0, 7);
        ink.fill();
      }
      const since = (now - falling) / 900;
      if (falling && since < 1) {
        const x = width * (0.12 + since * 0.5);
        const y = height * (0.06 + since * 0.2);
        ink.globalAlpha = Math.sin(since * Math.PI);
        ink.strokeStyle = "#fdf3dd";
        ink.lineWidth = 2;
        ink.beginPath();
        ink.moveTo(x, y);
        ink.lineTo(x - width * 0.09, y - height * 0.036);
        ink.stroke();
      }
      ink.globalAlpha = 1;
      // The moon: a disc, and another one of sky that bites it.
      const r = Math.min(width, height) * 0.06;
      const [mx, my] = [width * 0.86, height * 0.13];
      ink.fillStyle = "#ffe9b0";
      ink.beginPath();
      ink.arc(mx, my, r, 0, 7);
      ink.fill();
      ink.fillStyle = "#121731";
      ink.beginPath();
      ink.arc(mx - r * 0.48, my - r * 0.2, r * 0.86, 0, 7);
      ink.fill();
      const step = width / city.length;
      city.forEach((house, i) => {
        const top = height * (0.82 - house.height);
        ink.fillStyle = i % 2 ? "#1a2042" : "#20274d";
        ink.fillRect(i * step - 1, top, step + 2, height);
        ink.fillStyle = "#c99b4b";
        ink.globalAlpha = 0.75;
        for (let y = top + 12, n = 0; y < height * 0.82; y += 17, n++) {
          if ((house.lamp * 97 * (n + 1)) % 1 > 0.35 + night * 0.65) ink.fillRect(i * step + step * (0.2 + 0.45 * ((house.at * 31 * (n + 1)) % 1)), y, 4, 6);
        }
        ink.globalAlpha = 1;
      });
    }

    function loop(now) {
      night += (target - night) * 0.08;
      paint(now);
      frame = requestAnimationFrame(loop);
    }
    function wake() {
      cancelAnimationFrame(frame);
      if (document.hidden) return;
      if (calm.matches) {
        night = target;
        paint(performance.now());
      } else frame = requestAnimationFrame(loop);
    }

    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", wake);
    calm.addEventListener("change", wake);
    resize();
    wake();
    return {
      set(value) {
        target = value;
        if (calm.matches) wake();
      },
      wish() {
        if (!calm.matches) falling = performance.now() + 350;
      },
    };
  })();

  /* ---------- Input ---------- */

  function focusOn(cell) {
    windows.forEach((button, i) => (button.tabIndex = i === cell ? 0 : -1));
    windows[cell].focus({ preventScroll: true });
  }

  // Both: a mouse may play sound when it goes down, and a finger only when it lifts.
  for (const type of ["pointerdown", "pointerup"]) document.addEventListener(type, wakeAudio, true);
  document.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    wakeAudio();
    const key = event.key.toLowerCase();
    const move = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] }[key];
    if (move) {
      const at = Math.max(0, windows.findIndex((button) => button.tabIndex === 0));
      const column = Math.min(4, Math.max(0, (at % 5) + (windows.includes(document.activeElement) ? move[0] : 0)));
      const row = Math.min(4, Math.max(0, Math.floor(at / 5) + (windows.includes(document.activeElement) ? move[1] : 0)));
      focusOn(row * 5 + column);
    } else if (key === "r") restart();
    else if (key === "m") $("sound").click();
    else if (key === " " && mode === "replay") run.paused = !run.paused;
    else return;
    event.preventDefault();
  });

  onPress($("next"), next);
  onPress($("restart"), restart);
  $("sound").innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10v4h4l5 4V6L8 10z" fill="currentColor"/><path class="waves" d="M16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/><path class="cross" d="m17 10 4 4m0-4-4 4"/></svg>';
  $("sound").setAttribute("aria-label", t.sound);
  $("sound").setAttribute("aria-pressed", String(soundOn));
  onPress($("sound"), () => {
    soundOn = !soundOn;
    saved.set("sound", soundOn);
    $("sound").setAttribute("aria-pressed", String(soundOn));
    wakeAudio();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) audio?.suspend();
    else wakeAudio();
  });

  /* ---------- The hub ---------- */

  /** Tells something to the hub. Without the SDK, the game goes on just the same. */
  function hub(name, value) {
    window.StellarHub?.[name]?.(value);
  }

  startBlock();
  hub("onInit", ({ daily, replay }) => {
    if (replay) startReplay(replay);
    else if (daily) startDaily(daily);
  });
  hub("onVerified", ({ score, simulated }) => {
    if (mode === "daily") say(simulated ? t.simulated(score) : t.verified(score));
  });
})();
