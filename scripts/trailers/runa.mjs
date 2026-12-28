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

/** Una partida nueva, ya corriendo por el pueblo. */
async function start(k) {
  await k.click(/^New game/i);
  await k.sleep(500);
  await k.page.keyboard.type("Ada");
  await k.click(/^Start$/);
  await k.sleep(9000);
  await k.click(/^Hide chat$/);
  await k.hold();
  // El cartel del mercado tapa el camino: se lo rodea.
  await run(k, "d", 1100);
  await run(k, "w", 500);
}

/**
 * Para ahorrarse la caminata (son varios minutos), el héroe sale a la pradera con
 * el equipo que se compra en el pueblo. La pelea es la del juego, golpe por golpe.
 */
async function toMeadow(k) {
  await k.eval(() => {
    const { runa } = window.runaGame;
    for (const item of ["sword", "shield", "leather", "leather_cap", "boots"]) {
      runa.player.items.add(item);
      runa.player.equip(item);
    }
    runa.walker.action = () => ({ kind: "travel", to: "field" });
    runa.enter();
    delete runa.walker.action;
  });
  await k.sleep(8000);
  await k.hold();
  await k.eval(() => {
    const { field } = window.runaGame.runa;
    const foe = field.foes.find((f) => !f.dead);
    field.player.x = foe.x - 5;
    field.player.y = foe.y;
  });
  await k.sleep(2500);
  await k.press("d", 600);
}

/** El Coloso, por el portal de la pradera: el héroe aparece ya cerca, con unos niveles más. */
async function toColossus(k) {
  await k.eval(() => {
    const { runa } = window.runaGame;
    runa.field.combat = null;
    runa.player.gainXp(4000);
    runa.drain([{ type: "boss-enter" }]);
  });
  await k.sleep(9000);
  await k.hold();
  await k.eval(() => {
    const { player, boss } = window.runaGame.runa.field;
    player.x = boss.x - 20;
    player.y = boss.y - 8;
  });
  await k.sleep(900);
}

/** Pelea contra el Coloso: pega cuando lo tiene a mano y, cuando el juego marca un golpe, corre a la celda libre. */
async function duel(k, ms) {
  const held = new Set();
  const hold = async (keys) => {
    for (const key of "wasdf") {
      if (keys.includes(key) === held.has(key)) continue;
      await k.page.keyboard[held.has(key) ? "up" : "down"](key);
      if (!held.delete(key)) held.add(key);
    }
  };
  for (let t = 0; t < ms; t += 50) {
    const { at, near, look, safe } = await k.eval(() => {
      const { field } = window.runaGame.runa;
      if (!field?.boss) return {};
      const { camera, controls } = window.runaView;
      const { x, y } = field.player;
      return {
        at: [x, y],
        // Al pie del Coloso, del lado en que ni la lava ni las ruinas cortan el paso.
        near: [field.boss.x - 12, field.boss.y - 1],
        look: [controls.target.x - camera.position.x, controls.target.z - camera.position.z],
        safe: window.runaDodge?.safe,
      };
    });
    if (!at) break;
    const goal = safe ? [safe.x, safe.y] : near;
    const step = [goal[0] - at[0], goal[1] - at[1]];
    let keys = "f";
    if (Math.hypot(...step) >= (safe ? 1 : 2)) {
      // Las teclas son las de la cámara: adelante es hacia donde mira.
      const size = Math.hypot(...step) * Math.hypot(...look);
      const ahead = (step[0] * look[0] + step[1] * look[1]) / size;
      const right = (step[1] * look[0] - step[0] * look[1]) / size;
      keys = (ahead > 0.4 ? "w" : ahead < -0.4 ? "s" : "") + (right > 0.4 ? "d" : right < -0.4 ? "a" : "");
    }
    await hold(keys);
    await k.sleep(50);
  }
  await hold("");
}

const LONG = [
  {
    name: "title",
    seconds: 5,
    async ready(k) {
      // El primer toque prende la música.
      await k.clickAt(0.9, 0.5);
      await k.sleep(3000);
      await k.hold();
      await k.sleep(24_000);
    },
  },
  {
    name: "town",
    seconds: 5,
    ready: start,
    async play(k) {
      await run(k, "w", 1900);
      // Se abre del caserón y sigue el camino.
      await k.page.keyboard.down("w");
      await run(k, "d", 1300);
      await k.page.keyboard.up("w");
      await run(k, "w", 1800);
    },
  },
  { name: "fight", seconds: 6.6, ready: toMeadow, play: (k) => k.press("f", 6600) },
  { name: "boss", seconds: 10.9, ready: toColossus, play: (k) => duel(k, 10_900) },
];

export const plan = {
  alt: {
    es: "Un coloso de piedra y lava mira a un héroe de cabeza cuadrada. El héroe corre por una ciudad al amanecer, voltea a espadazos a un mosquito gigante y sigue por el reino de neón que tiene enfrente y al borde de un río de lava.",
    en: "A colossus of stone and lava looks down at a square-headed hero. The hero runs through a town at dawn, cuts down a giant mosquito with a sword and goes on through the neon kingdom across the way and along a river of lava.",
  },
  close: { paper: "#1c1024", ink: "#ffd9a0", accent: "#ff7a2f" },
  full: {
    close: { paper: "#1c1024", ink: "#ffd9a0", accent: "#ff7a2f", seconds: 3 },
    alt: {
      es: "Un héroe de cabeza cuadrada corre por una ciudad al amanecer, voltea a espadazos a un mosquito gigante en la pradera y termina frente al Coloso, una mole de piedra entre ríos de lava: esquiva lo que puede y le pega hasta quedar casi sin vida. Suenan la música, los golpes y la voz del Coloso.",
      en: "A square-headed hero runs through a town at dawn, cuts down a giant mosquito in the meadow and ends up facing the Colossus, a mass of stone among rivers of lava, dodging what it can and striking back until it is barely alive. You hear the music, the blows and the voice of the Colossus.",
    },
    shots: LONG,
  },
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
      ready: start,
      play: (k) => run(k, "w", 3200),
    },
    { name: "fight", seconds: 4.6, ready: toMeadow, play: (k) => k.press("f", 4600) },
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
