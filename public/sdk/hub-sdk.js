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
 * Los datos del jugador llegan de dos formas, según cómo corre el juego:
 *  - Con origen propio, el hub los manda por postMessage sólo a ese origen.
 *  - Con origen opaco (build alojado sin allow-same-origin) no hay origen que
 *    fijar: llegan por un MessagePort que este SDK le pasa al hub con
 *    "sgh:ready", y que sólo tiene este documento.
 */
(function () {
  var embedded = window.parent && window.parent !== window;
  var initHandlers = [];
  var initData = null;

  function send(msg, transfer) {
    if (!embedded) return;
    // El SDK no sabe desde qué origen lo abre el hub (producción, preview o
    // local). Sólo salen eventos del juego: nada sensible va por acá.
    if (transfer) window.parent.postMessage(msg, "*", transfer);
    else window.parent.postMessage(msg, "*");
  }

  function receiveInit(data) {
    if (!data || data.type !== "sgh:init" || initData) return;
    initData = { player: data.player || { name: "Invitado", address: null }, gameId: data.gameId };
    initHandlers.forEach(function (fn) {
      try {
        fn(initData);
      } catch (e) {
        console.error(e);
      }
    });
  }

  window.addEventListener("message", function (event) {
    if (event.source !== window.parent) return;
    receiveInit(event.data);
  });

  window.StellarHub = {
    embedded: embedded,
    onInit: function (fn) {
      if (initData) fn(initData);
      else initHandlers.push(fn);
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
  };

  if (!embedded) return;
  if (typeof window.MessageChannel === "function") {
    var channel = new window.MessageChannel();
    channel.port1.onmessage = function (event) {
      receiveInit(event.data);
    };
    send({ type: "sgh:ready" }, [channel.port2]);
  } else {
    send({ type: "sgh:ready" });
  }
})();
