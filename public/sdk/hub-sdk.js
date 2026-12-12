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
 */
(function () {
  var embedded = window.parent && window.parent !== window;
  var initHandlers = [];
  var initData = null;

  function send(msg) {
    if (!embedded) return;
    // El iframe corre con origen opaco, así que no hay un origen que fijar.
    // Sólo se mandan eventos del juego; nada sensible sale por acá.
    window.parent.postMessage(msg, "*");
  }

  window.addEventListener("message", function (event) {
    if (event.source !== window.parent) return;
    var data = event.data;
    if (!data || data.type !== "sgh:init") return;
    initData = { player: data.player || { name: "Invitado", address: null }, gameId: data.gameId };
    initHandlers.forEach(function (fn) {
      try {
        fn(initData);
      } catch (e) {
        console.error(e);
      }
    });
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

  send({ type: "sgh:ready" });
})();
