/**
 * SDK del Stellar Game Hub para juegos web.
 *
 * Se incluye con <script src="/sdk/hub-sdk.js"></script> y expone
 * window.StellarHub. Si el juego se abre fuera del hub, todas las llamadas
 * son no-ops: el mismo build sirve suelto o dentro del launcher.
 *
 *   StellarHub.onInit(({ player }) => ...)   // nombre y dirección del jugador
 *   StellarHub.score(120)                    // puntaje en vivo (HUD del hub)
 *   StellarHub.gameOver(120)                 // fin de partida, guarda récord
 *   StellarHub.submit(120)                   // guarda récord sin terminar la partida
 *   StellarHub.achievement("score-500")      // id declarado en el manifiesto
 *
 * Un juego con partidas verificadas (docs/verified-runs.md) recibe además, en
 * onInit, `daily` (el tablero del día de ese jugador) y `replay` (una partida
 * para volver a ver). Cada uno es null si no hay. A un juego que no los usa el
 * hub no se los manda, y recibe lo mismo de siempre. Si el tablero del día no
 * estaba listo (`daily` null), el hub puede mandarlo después: ahí, y sólo ahí,
 * onInit se llama por segunda vez.
 *
 *   StellarHub.submitRun({ day, moves, count, score })  // la partida entera, al terminar
 *   StellarHub.onVerified(({ day, count, score, simulated }) => ...)  // el contrato confirmó esa partida
 *                                       // (con simulated en true, no: es el modo de desarrollo del hub)
 *
 * Los datos del jugador llegan de dos formas, según cómo corre el juego:
 *  - Con origen propio, el hub los manda por postMessage sólo a ese origen.
 *  - Con origen opaco (build alojado sin allow-same-origin) no hay origen que
 *    fijar: llegan por un MessagePort que este SDK le pasa al hub con
 *    "sgh:ready", y que sólo tiene este documento.
 */
(function () {
  var embedded = window.parent && window.parent !== window;
  var initHandlers = [];
  var verifiedHandlers = [];
  var initData = null;

  function send(msg, transfer) {
    if (!embedded) return;
    // El SDK no sabe desde qué origen lo abre el hub (producción, preview o
    // local). Sólo salen eventos del juego: nada sensible va por acá.
    if (transfer) window.parent.postMessage(msg, "*", transfer);
    else window.parent.postMessage(msg, "*");
  }

  /** Lo común a `daily` y `replay`: la semilla, 32 bytes en hexadecimal. */
  function hasSeed(value) {
    return !!value && typeof value === "object" && typeof value.seed === "string" && /^[0-9a-f]{64}$/i.test(value.seed);
  }

  /** El tablero del día, o null si falta o no tiene la forma acordada. */
  function readDaily(value) {
    if (!hasSeed(value) || !Number.isInteger(value.day) || !Number.isFinite(value.closesAt)) return null;
    return { day: value.day, seed: value.seed, closesAt: value.closesAt };
  }

  /** La partida para volver a ver, o null. Las jugadas las valida el juego al reproducirlas. */
  function readReplay(value) {
    if (!hasSeed(value) || typeof value.moves !== "string" || !Number.isInteger(value.count)) return null;
    return { seed: value.seed, moves: value.moves, count: value.count, player: String(value.player || "") };
  }

  /** Bytes a base64url sin relleno, como viajan las jugadas. */
  function base64url(bytes) {
    var text = "";
    for (var i = 0; i < bytes.length; i++) text += String.fromCharCode(bytes[i]);
    return window.btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  /** El primer init vale siempre; otro, sólo si trae el tablero del día que al primero le faltaba. */
  function counts(data) {
    return !initData || (initData.daily === null && readDaily(data.daily) !== null);
  }

  function call(handlers, data) {
    handlers.forEach(function (fn) {
      try {
        fn(data);
      } catch (e) {
        console.error(e);
      }
    });
  }

  function receive(data) {
    if (!data) return;
    if (data.type === "sgh:verified" && Number.isInteger(data.day) && Number.isInteger(data.count) && Number.isFinite(data.score)) {
      call(verifiedHandlers, { day: data.day, count: data.count, score: data.score, simulated: data.simulated === true });
      return;
    }
    if (data.type !== "sgh:init" || !counts(data)) return;
    initData = { player: data.player || { name: "Invitado", address: null }, gameId: data.gameId };
    if ("daily" in data) initData.daily = readDaily(data.daily);
    if ("replay" in data) initData.replay = readReplay(data.replay);
    call(initHandlers, initData);
  }

  window.addEventListener("message", function (event) {
    if (event.source !== window.parent) return;
    receive(event.data);
  });

  window.StellarHub = {
    embedded: embedded,
    onInit: function (fn) {
      initHandlers.push(fn);
      if (initData) fn(initData);
    },
    onVerified: function (fn) {
      verifiedHandlers.push(fn);
    },
    score: function (value) {
      send({ type: "sgh:score", value: Number(value) || 0 });
    },
    gameOver: function (score) {
      send({ type: "sgh:gameover", score: Number(score) || 0 });
    },
    submit: function (score) {
      send({ type: "sgh:record", score: Number(score) || 0 });
    },
    achievement: function (id) {
      send({ type: "sgh:achievement", id: String(id) });
    },
    /**
     * Manda la partida del día para que el hub la verifique. `moves` son los
     * bytes ya empaquetados (Uint8Array) o su texto en base64url.
     */
    submitRun: function (run) {
      send({
        type: "sgh:run",
        day: Number(run.day),
        moves: typeof run.moves === "string" ? run.moves : base64url(run.moves),
        count: Number(run.count),
        score: Number(run.score) || 0,
      });
    },
  };

  if (!embedded) return;
  if (typeof window.MessageChannel === "function") {
    var channel = new window.MessageChannel();
    channel.port1.onmessage = function (event) {
      receive(event.data);
    };
    send({ type: "sgh:ready" }, [channel.port2]);
  } else {
    send({ type: "sgh:ready" });
  }
})();
