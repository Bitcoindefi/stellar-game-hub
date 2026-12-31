/**
 * La pantalla, los turnos y el sonido. Las reglas están en rules.js y la
 * máquina en machine.js. Se abre jugando: no hay menú ni nombre que escribir.
 */
(function (window) {
  "use strict";

  const { document } = window;
  const { ROWS, COLUMNS, landing, replay } = window.C4Rules;
  const { LEVELS, choose } = window.C4Machine;
  const $ = (id) => document.getElementById(id);

  /* ---------- Textos. El hub manda el idioma de su página en ?lang= ---------- */

  const TEXTS = {
    es: {
      title: "Cuatro en línea",
      basedOn: "Basado en c4, de",
      license: "licencia MIT",
      modes: "Cómo se juega",
      machine: "Contra la máquina",
      two: "De a dos",
      levels: "Nivel de la máquina",
      easy: "Fácil",
      normal: "Normal",
      hard: "Difícil",
      columns: "Columnas del tablero",
      column: (n, cells) => `Columna ${n}: ${cells}`,
      columnFull: "llena",
      columnEmpty: "vacía",
      of: { 1: "roja", 2: "azul" },
      hello: "Tocá una columna y soltá tu ficha. Cuatro en línea ganan.",
      yourTurn: "Te toca.",
      thinking: "Está pensando la máquina.",
      machinePlayed: (n) => `La máquina jugó en la ${n}. Te toca.`,
      turnOf: { 1: "Juega la roja.", 2: "Juega la azul." },
      youWin: "¡Cuatro en línea! Ganaste.",
      youLose: "Ganó la máquina.",
      winnerIs: { 1: "Ganó la roja.", 2: "Ganó la azul." },
      draw: "Empate: no queda lugar.",
      streak: (now, best) => `Racha: ${now}. La mejor: ${best}`,
      newGame: "Partida nueva",
      again: "Jugar otra",
      undo: "Deshacer",
      soundOn: "Sonido prendido",
      soundOff: "Sonido apagado",
    },
    en: {
      title: "Four in a Row",
      basedOn: "Based on c4, by",
      license: "MIT license",
      modes: "How to play",
      machine: "Against the machine",
      two: "Two players",
      levels: "Machine level",
      easy: "Easy",
      normal: "Normal",
      hard: "Hard",
      columns: "Board columns",
      column: (n, cells) => `Column ${n}: ${cells}`,
      columnFull: "full",
      columnEmpty: "empty",
      of: { 1: "red", 2: "blue" },
      hello: "Pick a column and drop your disc. Four in a row wins.",
      yourTurn: "Your turn.",
      thinking: "The machine is thinking.",
      machinePlayed: (n) => `The machine played column ${n}. Your turn.`,
      turnOf: { 1: "Red's turn.", 2: "Blue's turn." },
      youWin: "Four in a row! You win.",
      youLose: "The machine wins.",
      winnerIs: { 1: "Red wins.", 2: "Blue wins." },
      draw: "It's a draw: the board is full.",
      streak: (now, best) => `Streak: ${now}. Best: ${best}`,
      newGame: "New game",
      again: "Play again",
      undo: "Undo",
      soundOn: "Sound on",
      soundOff: "Sound off",
    },
  };
  const asked = new URLSearchParams(window.location.search).get("lang") || window.navigator.language || "en";
  const lang = asked.toLowerCase().startsWith("es") ? "es" : "en";
  const t = TEXTS[lang];
  document.documentElement.lang = lang;
  document.title = t.title;
  for (const node of document.querySelectorAll("[data-text]")) node.textContent = t[node.dataset.text];
  for (const node of document.querySelectorAll("[data-label]")) node.setAttribute("aria-label", t[node.dataset.label]);

  /* ---------- Lo guardado. Si el navegador no deja, se juega igual ---------- */

  const saved = {
    get(key) {
      try {
        return JSON.parse(window.localStorage.getItem(`c4:${key}`));
      } catch {
        return null;
      }
    },
    set(key, value) {
      try {
        window.localStorage.setItem(`c4:${key}`, JSON.stringify(value));
      } catch {
        /* Dura lo que dure la pestaña. */
      }
    },
  };

  /* ---------- Sonido: se hace acá, sin archivos, y recién con el primer toque ---------- */

  let audio = null;
  let soundOn = saved.get("sound") !== false;

  function wakeAudio() {
    if (!soundOn || !window.AudioContext) return;
    audio ??= new window.AudioContext();
    if (audio.state === "suspended") audio.resume().catch(() => {});
  }

  function note(frequency, wait, length, volume) {
    if (!audio || !soundOn) return;
    const start = audio.currentTime + wait;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = "triangle";
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(start);
    oscillator.stop(start + length);
  }
  const tock = (player, row) => note(player === 1 ? 220 : 175, 0.09 + row * 0.055, 0.14, 0.2);
  const fanfare = () => [392, 494, 587, 784].forEach((f, i) => note(f, 0.35 + i * 0.1, 0.4, 0.13));
  const sigh = () => [262, 196].forEach((f, i) => note(f, 0.35 + i * 0.16, 0.45, 0.12));

  /* ---------- La partida ---------- */

  /** El jugador siempre es la roja (1); la máquina, la azul (2). */
  const YOU = 1;
  const MACHINE = 2;
  const THINK_MS = 420;

  let mode = saved.get("mode") === "two" ? "two" : "machine";
  let level = Object.hasOwn(LEVELS, saved.get("level") ?? "") ? saved.get("level") : "easy";
  let first = 1;
  let moves = [];
  let game = replay([]);
  let counted = false;
  let timer = 0;

  /** Rachas contra la máquina, una por nivel. */
  const streaks = Object.fromEntries(
    Object.keys(LEVELS).map((key) => {
      const it = saved.get("streaks")?.[key];
      const whole = (n) => (Number.isInteger(n) && n > 0 ? n : 0);
      return [key, { now: whole(it?.now), best: whole(it?.best) }];
    }),
  );

  const machineTurn = () => mode === "machine" && !game.over && game.turn === MACHINE;

  function save() {
    saved.set("mode", mode);
    saved.set("level", level);
    saved.set("game", { mode, level, first, moves, counted });
  }

  function start(who) {
    window.clearTimeout(timer);
    first = who;
    moves = [];
    game = replay(moves, first);
    counted = false;
    save();
    draw(null);
    say(mode === "two" ? t.turnOf[game.turn] : machineTurn() ? t.thinking : t.hello);
    think();
  }

  function drop(column) {
    const cell = game.over ? -1 : landing(game.cells, column);
    if (cell === -1) return;
    const player = game.turn;
    moves.push(column);
    game = replay(moves, first);
    tock(player, Math.floor(cell / COLUMNS));
    if (game.over) finish();
    else if (mode === "two") say(t.turnOf[game.turn]);
    else say(player === MACHINE ? t.machinePlayed(column + 1) : t.thinking);
    save();
    draw(cell);
    think();
  }

  function finish() {
    if (game.winner === 0) say(t.draw);
    else if (mode === "two") say(t.winnerIs[game.winner]);
    else say(game.winner === YOU ? t.youWin : t.youLose);
    if (game.winner !== 0) (mode === "two" || game.winner === YOU ? fanfare : sigh)();
    if (mode !== "machine" || counted) return;
    counted = true;
    const streak = streaks[level];
    // Un empate no corta la racha ni la sube.
    if (game.winner === YOU) streak.best = Math.max(streak.best, ++streak.now);
    else if (game.winner === MACHINE) streak.now = 0;
    saved.set("streaks", streaks);
  }

  function think() {
    window.clearTimeout(timer);
    if (!machineTurn()) return;
    timer = window.setTimeout(() => {
      if (machineTurn()) drop(choose(game.cells, MACHINE, level));
    }, THINK_MS);
  }

  /** Contra la máquina, sólo en fácil: vuelve hasta tu jugada anterior. De a dos, una ficha. */
  function undoable() {
    if (game.over) return 0;
    if (mode === "two") return moves.length > 0 ? 1 : 0;
    if (level !== "easy" || game.turn !== YOU) return 0;
    return moves.length >= 2 ? 2 : 0;
  }

  function undo() {
    const count = undoable();
    if (!count) return;
    moves.splice(-count);
    game = replay(moves, first);
    save();
    draw(null);
    say(mode === "two" ? t.turnOf[game.turn] : t.yourTurn);
  }

  /* ---------- El dibujo ---------- */

  /** Cada color lleva su dibujo, para quien no distingue uno del otro. */
  const SYMBOLS = {
    1: '<circle class="symbol" cx="50" cy="50" r="28"/>',
    2: '<path class="symbol" d="M50 24 76 50 50 76 24 50Z"/>',
  };

  function disc(cell, player, className = "") {
    const node = document.createElement("div");
    node.className = `disc p${player} ${className}`;
    node.style.setProperty("--row", String(Math.floor(cell / COLUMNS)));
    node.style.setProperty("--column", String(cell % COLUMNS));
    node.innerHTML = `<svg viewBox="0 0 100 100"><circle class="body" cx="50" cy="50" r="50"/>${SYMBOLS[player]}</svg>`;
    return node;
  }

  function mark(cell, className) {
    const node = document.createElement("div");
    node.className = `mark ${className}`;
    node.style.setProperty("--row", String(Math.floor(cell / COLUMNS)));
    node.style.setProperty("--column", String(cell % COLUMNS));
    return node;
  }

  const columns = Array.from({ length: COLUMNS }, (_, column) => {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.column = String(column);
    button.addEventListener("click", () => {
      wakeAudio();
      if (!machineTurn()) drop(column);
    });
    button.addEventListener("pointerenter", (event) => event.pointerType === "mouse" && preview(column));
    button.addEventListener("pointerleave", () => preview(-1));
    button.addEventListener("focus", () => button.matches(":focus-visible") && preview(column));
    button.addEventListener("blur", () => preview(-1));
    $("columns").append(button);
    return button;
  });

  /** Dónde caería la ficha en esa columna. -1 la saca. */
  function preview(column) {
    $("discs").querySelector(".ghost")?.remove();
    if (column === -1 || game.over || machineTurn()) return;
    const cell = landing(game.cells, column);
    if (cell !== -1) $("discs").append(disc(cell, game.turn, "ghost"));
  }

  /** Vuelve a armar el tablero. `fresh`: el casillero de la ficha que cae ahora. */
  function draw(fresh) {
    const won = new Set(game.line ?? []);
    $("discs").replaceChildren(
      ...game.cells.flatMap((player, cell) => (player ? [disc(cell, player, `${cell === fresh ? "falling" : ""} ${won.has(cell) ? "won" : ""}`)] : [])),
    );
    $("marks").replaceChildren(...(won.size ? [...won].map((cell) => mark(cell, "won")) : game.last >= 0 ? [mark(game.last, "last")] : []));
    $("board").classList.toggle("over", won.size > 0);

    const waiting = game.over || machineTurn();
    columns.forEach((button, column) => {
      const pile = [];
      for (let row = ROWS - 1; row >= 0; row--) {
        const player = game.cells[row * COLUMNS + column];
        if (player) pile.push(t.of[player]);
      }
      const isFull = pile.length === ROWS;
      // aria-disabled y no disabled: con disabled el foco del teclado se pierde en cada turno.
      button.setAttribute("aria-disabled", String(waiting || isFull));
      button.setAttribute("aria-label", t.column(column + 1, pile.length === 0 ? t.columnEmpty : isFull ? `${t.columnFull}, ${pile.join(", ")}` : pile.join(", ")));
    });

    press("modes", mode);
    press("levels", level);
    $("levels").hidden = mode === "two";
    $("undo").hidden = mode === "machine" && level !== "easy";
    $("undo").disabled = undoable() === 0;
    $("again").textContent = game.over ? t.again : t.newGame;
    $("again").classList.toggle("invite", game.over);
    const streak = streaks[level];
    $("streak").textContent = mode === "machine" && streak.best > 0 ? t.streak(streak.now, streak.best) : "";
    $("sound").setAttribute("aria-pressed", String(soundOn));
    $("sound").setAttribute("aria-label", soundOn ? t.soundOn : t.soundOff);
  }

  function press(id, value) {
    for (const button of $(id).children) button.setAttribute("aria-pressed", String(button.dataset.value === value));
  }

  const say = (message) => ($("status").textContent = message);

  /* ---------- Lo que se toca ---------- */

  $("modes").addEventListener("click", (event) => {
    const value = event.target.closest("button")?.dataset.value;
    if (!value || value === mode) return;
    mode = value;
    start(1);
  });
  $("levels").addEventListener("click", (event) => {
    const value = event.target.closest("button")?.dataset.value;
    if (!value || value === level) return;
    level = value;
    start(1);
  });
  // Una vez cada uno: quien no empezó la anterior, empieza ésta.
  const again = () => start(moves.length === 0 ? first : 3 - first);
  $("again").addEventListener("click", () => {
    wakeAudio();
    again();
  });
  $("undo").addEventListener("click", undo);
  $("sound").addEventListener("click", () => {
    soundOn = !soundOn;
    saved.set("sound", soundOn);
    wakeAudio();
    draw(null);
  });

  document.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
    if (/^[1-7]$/.test(event.key)) {
      wakeAudio();
      if (!machineTurn()) drop(Number(event.key) - 1);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      const from = columns.indexOf(document.activeElement);
      const step = event.key === "ArrowRight" ? 1 : -1;
      columns[from === -1 ? 3 : (from + step + COLUMNS) % COLUMNS].focus();
      event.preventDefault();
    } else if (event.key.toLowerCase() === "r") again();
    else if (event.key.toLowerCase() === "u") undo();
  });

  /* ---------- Entrada: sigue la partida que quedó, si se puede leer ---------- */

  function resume() {
    const old = saved.get("game");
    if (!old || old.mode !== mode || old.level !== level || !Array.isArray(old.moves) || (old.first !== 1 && old.first !== 2)) return false;
    const state = replay(old.moves, old.first);
    if (!state || state.over || old.moves.length === 0) return false;
    first = old.first;
    moves = old.moves.slice();
    game = state;
    draw(null);
    say(mode === "two" ? t.turnOf[game.turn] : machineTurn() ? t.thinking : t.yourTurn);
    think();
    return true;
  }
  if (!resume()) start(1);
})(window);
