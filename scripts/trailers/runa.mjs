/** RUNA: la portada, y una corrida por los lugares de su mundo en 3D. */

/** Va a uno de los lugares (teclas del 1 al 7) y espera a que termine de armarse. */
async function visit(k, place) {
  await k.key(place);
  await k.sleep(4500);
}

/** Corre para un lado, con Shift. */
async function run(k, key, ms) {
  await k.page.keyboard.down("Shift");
  await k.press(key, ms);
  await k.page.keyboard.up("Shift");
}

export const plan = {
  alt: {
    es: "Un coloso de piedra y lava mira a un héroe de cabeza cuadrada. El héroe corre por una ciudad al amanecer, por el reino de neón que tiene enfrente, por un prado con mosquitos gigantes y al borde de un río de lava.",
    en: "A colossus of stone and lava looks down at a square-headed hero. The hero runs through a town at dawn, the neon kingdom across the way, a meadow with giant mosquitoes and along a river of lava.",
  },
  close: { paper: "#1c1024", ink: "#ffd9a0", accent: "#ff7a2f" },
  async before(k) {
    // Sin conexión con otros jugadores: en la grabación no aparece nadie.
    await k.page.addInitScript(() => {
      delete window.RTCPeerConnection;
    });
  },
  shots: [
    {
      name: "title",
      seconds: 2.8,
      // La cámara de la portada gira: a los 27 segundos el sol asoma detrás del coloso.
      async ready(k) {
        await k.sleep(3000);
        await k.hold();
        await k.sleep(24_000);
      },
    },
    {
      // Una partida nueva: con la vida, el mapa y la primera misión.
      name: "game",
      seconds: 3.2,
      async ready(k) {
        await k.click(/^New game/i);
        await k.sleep(500);
        await k.page.keyboard.type("Ada");
        await k.click(/^Start$/);
        await k.sleep(9000);
        await k.hold();
        // El cartel del mercado tapa el camino: se lo rodea.
        await run(k, "d", 1100);
        await run(k, "w", 500);
      },
      play: (k) => run(k, "w", 3200),
    },
    {
      // Los otros lugares, con el modo de explorar que ofrece la portada.
      name: "nox",
      seconds: 2.8,
      async ready(k) {
        await k.page.reload();
        await k.click(/explore the 3d world|recorrer el mundo/i, 60_000);
        await k.sleep(15_000);
        await k.page.addStyleTag({ content: "#hud, #links { visibility: hidden }" });
        await visit(k, "2");
        await k.hold();
        // Hasta el puesto del mercado; de ahí, para el lado de la calle.
        await run(k, "d", 2000);
        await run(k, "a", 400);
      },
      async play(k) {
        await run(k, "a", 1150);
        await run(k, "d", 1650);
      },
    },
    {
      name: "meadow",
      seconds: 3,
      from: 0.9,
      async ready(k) {
        await visit(k, "6");
        await k.hold();
      },
      async play(k) {
        await k.press("w", 2200);
        await k.press("d", 1700);
      },
    },
    {
      name: "lava",
      seconds: 2,
      take: "end",
      async ready(k) {
        await visit(k, "5");
        await k.hold();
        for (const key of "wds") await k.press(key, 2200);
      },
      play: (k) => k.press("a", 2400),
    },
  ],
};
