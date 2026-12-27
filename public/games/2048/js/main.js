/**
 * Arma el juego: el tablero, los tres modos (clásico, desafío diario y
 * repetición) y la conversación con el hub. Fuera del hub se juega igual: el
 * clásico entero y el desafío como práctica.
 */
(function (window) {
  "use strict";

  const { document } = window;
  const { t } = window.SGHTexts;
  const { Ui, byId } = window.SGHUi;
  const { fromBase64url } = window.SGHRun;

  /** Las fichas que dan un logro del hub: 512, 1024, 2048 y 4096. */
  const GOALS = window.SGH2048.BADGE_EXPONENTS.slice(0, 4);

  const nothing = () => {};
  const hub = window.StellarHub || { embedded: false, onInit: nothing, score: nothing, gameOver: nothing, submit: nothing, achievement: nothing, submitRun: nothing };

  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const reduced = () => motion.matches;

  /**
   * Lo que guarda el juego además del clásico, que usa sus claves de siempre.
   * Sin lugar o sin permiso para guardar se juega igual.
   */
  const store = {
    keys: (prefix) => Object.keys(window.localStorage).filter((key) => key.startsWith(prefix)),
    read(key) {
      try {
        return JSON.parse(window.localStorage.getItem(key));
      } catch {
        return null;
      }
    },
    write(key, value) {
      try {
        window.localStorage.setItem(key, JSON.stringify(value));
      } catch {
        /* no se guarda: la partida sigue en memoria */
      }
    },
    remove: (key) => window.localStorage.removeItem(key),
  };

  const achieved = new Set();

  const app = {
    hub,
    store,
    reduced,
    ui: new Ui(reduced),
    board: new window.SGHBoard(byId("board"), reduced),
    tape: new window.SGHTape.Tape(byId("tape"), reduced),
    sound: new window.SGHSound(store.read("sound") !== false),

    /** Un logro, una sola vez desde que se abrió el juego. */
    achieve(id) {
      if (achieved.has(id)) return;
      achieved.add(id);
      hub.achievement(id);
    },

    /** Los logros de ficha que corresponden al exponente más alto del tablero. */
    reach(exponent) {
      for (const goal of GOALS) if (exponent >= goal) app.achieve(`tile-${2 ** goal}`);
    },

    go(name) {
      modes[current].leave();
      current = name;
      app.ui.closeSheet();
      app.ui.setMode(name);
      modes[name].enter();
    },

    watch(source) {
      modes.replay.open(source);
      app.go("replay");
    },
  };

  const modes = {
    classic: new window.SGHClassicMode(app),
    daily: new window.SGHDailyMode(app),
    replay: new window.SGHReplayMode(app),
  };
  let current = "classic";

  // ------------------------------------------------------------ entrada

  window.SGHInput.listen({
    gesture: () => app.sound.unlock(),
    move: (direction) => modes[current].move(direction),
    // R empieza de nuevo sólo en el clásico, como siempre: en el desafío borraría una partida anotada.
    restart: () => current === "classic" && modes.classic.restart(),
    toggle: () => current === "replay" && modes.replay.toggle(),
    escape: () => app.ui.escape?.(),
  });

  for (const tab of byId("modes").children) {
    tab.addEventListener("click", () => {
      store.write("mode", tab.dataset.mode);
      if (tab.dataset.mode !== current) app.go(tab.dataset.mode);
    });
  }

  app.go(store.read("mode") === "daily" ? "daily" : "classic");

  app.ui.setSound(app.sound.enabled);
  byId("sound").addEventListener("click", () => {
    app.sound.enabled = !app.sound.enabled;
    app.sound.unlock();
    store.write("sound", app.sound.enabled);
    app.ui.setSound(app.sound.enabled);
  });

  window.addEventListener("resize", () => {
    app.tape.draw();
    app.ui.drawSheetStrip();
    modes.replay.drawProgress();
  });

  // ---------------------------------------------------------------- hub

  /** Una dirección de Stellar no entra en pantalla: "GABCDE...WXYZ". Un nombre va tal cual. */
  function shortPlayer(player) {
    return /^[GC][A-Z2-7]{55}$/.test(player) ? `${player.slice(0, 6)}...${player.slice(-4)}` : player.slice(0, 40);
  }

  function readReplay({ seed, moves, count, player }) {
    let bytes;
    try {
      bytes = fromBase64url(moves);
    } catch {
      bytes = new Uint8Array(0); // No es una partida: la repetición lo dice en pantalla.
    }
    return { seed, bytes, count, title: player ? t.replayOf(shortPlayer(player)) : t.replayAnonymous };
  }

  // Va al final: si el hub ya contestó, esto se llama en el acto y cambia de pantalla.
  hub.onInit((init) => {
    modes.daily.receive(init);
    if (init.replay) {
      app.watch({ ...readReplay(init.replay), from: init.daily ? "daily" : "classic" });
      return;
    }
    // Con un tablero nuevo para hoy y nada empezado, se abre directo el desafío.
    const chosen = store.read("mode");
    if (init.daily && chosen === null && current === "classic" && modes.classic.untouched) app.go("daily");
  });

  document.fonts?.ready.then(() => app.tape.draw());
})(window);
