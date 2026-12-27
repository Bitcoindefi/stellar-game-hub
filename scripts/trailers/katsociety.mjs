/**
 * Katsociety: el gatito nuevo se arma y se juega con el mouse, como cualquiera.
 * Los juegos del Arcade los juega el robot de práctica que trae cada uno.
 */

/** Entra con un gatito nuevo, como cualquiera que juega por primera vez. */
async function adopt(k) {
  await k.until(() => typeof G !== "undefined" && G.scene === "create" && !document.getElementById("loading"));
  await k.page.locator("#create input[type=text]").first().fill("Mora");
  await k.eval(() => {
    G.state.daily = G.today();
  });
  await k.click("#create .go");
  await k.until(() => G.scene === "house" && G.pet);
  await k.eval(() => {
    UI.closeAll();
    for (const x of document.querySelectorAll("#goals .gx, #s0goals .gx")) x.click();
    Object.assign(G.state, { coins: 3200, level: 4 });
    for (const id of ["sofa_rojo", "lampara_pie", "cuadro_pez", "estanteria", "tele_retro"]) {
      G.addItem(id);
      G.placeFromInventory(id);
    }
    G.stopDecorate();
  });
}

const go = async (k, scene, arg) => {
  await k.eval(([scene, arg]) => G.goto(scene, arg), [scene, arg]);
  await k.until((scene) => G.scene === scene && document.getElementById("wipe").className !== "in", scene);
};

/** Un juego del Arcade, jugado por el robot de práctica que trae cada uno. */
async function arcade(k, id) {
  await k.eval((id) => {
    const def = Arcade.get(id);
    if (!def.__create) {
      def.__create = def.create;
      def.create = (api) => (window.__game = def.__create(api));
    }
    Arcade.play(id, { quick: true });
  }, id);
}
async function robot(k, id, ms) {
  const { w, h } = await k.eval((id) => ({ w: Arcade.get(id).w, h: Arcade.get(id).h }), id);
  const box = await k.page.locator("canvas").last().boundingBox();
  const at = ([x, y]) => [box.x + (x / w) * box.width, box.y + (y / h) * box.height];
  const { mouse, keyboard } = k.page;
  for (let t = 0; t < ms; t += 33) {
    const act = await k.eval((t) => window.__game.bot?.(t), t / 1000);
    if (act?.tap) await mouse.click(...at(act.tap));
    if (act?.down) {
      await mouse.move(...at(act.down));
      await mouse.down();
    }
    if (act?.move) await mouse.move(...at(act.move));
    if (act?.up) await mouse.up();
    if (act?.key) await keyboard.press({ left: "ArrowLeft", right: "ArrowRight", up: "ArrowUp", down: "ArrowDown", action: "Space" }[act.key]);
    await k.sleep(33);
  }
}

/** Cada cambio: qué fila del creador, y cuál de sus botones. */
const LOOKS = [[0, 1], [1, 3], [0, 2], [5, 3], [0, 8], [1, 2], [2, 5], [0, 6], [1, 1]];

/** Un juego del Arcade a mitad de partida. */
const arcadeShot = (id, seconds, crop, warmup = 4500) => ({
  name: id,
  seconds,
  crop,
  async ready(k) {
    await k.hold();
    await arcade(k, id);
    await k.sleep(400);
    await robot(k, id, warmup);
  },
  play: (k) => robot(k, id, seconds * 1000),
});

export const plan = {
  url: "https://katsociety.vercel.app/?test&notitle",
  alt: {
    es: "Un gatito de papel cambia de pelaje, de manchas y de orejas. Después pasea por un pueblo con vecinos y nieve, pesca en un lago, trepa edificios de toldo en toldo, espanta ratones de la huerta y apila cajas.",
    en: "A paper kitten changes its coat, its patches and its ears. Then it strolls through a snowy town full of neighbors, fishes in a lake, climbs buildings from awning to awning, chases mice out of the garden and stacks boxes.",
  },
  close: { paper: "#fff6e6", ink: "#4a3226", accent: "#f0745a", title: "Katsociety" },
  async before(k) {
    // Sin servidor: ni una visita, ni un dato de otra persona en la grabación.
    await k.page.route(/\/api\//, (route) => route.abort());
  },
  async open(k) {
    await k.until(() => typeof G !== "undefined" && G.scene === "create" && !document.getElementById("loading"));
    // Con ?test el juego corre acelerado: acá va a su velocidad de siempre.
    await k.eval(() => (Engine.speed = 1));
  },
  shots: [
    {
      name: "look",
      seconds: 2.8,
      ready: (k) => k.sleep(2500),
      async play(k) {
        await k.sleep(250);
        for (const [row, item] of LOOKS) {
          await k.eval(([row, item]) => document.querySelectorAll("#create .swatches, #create .opts")[row].children[item].click(), [row, item]);
          await k.sleep(280);
        }
      },
    },
    {
      name: "town",
      seconds: 2.8,
      crop: [0.21, 0.235, 0.58],
      async ready(k) {
        await adopt(k);
        await go(k, "town");
        await k.sleep(5500);
      },
    },
    {
      name: "lake",
      seconds: 3.4,
      crop: [0.13, 0.26, 0.74],
      take: "end",
      async ready(k) {
        await go(k, "lake");
        await k.hold();
        await k.sleep(4500);
        await k.eval(() => G.fishCast());
        await k.until(() => G.fish.mode === "bite");
      },
      async play(k) {
        const pull = () => k.eval(() => document.querySelector("#fishbar button").click());
        await k.sleep(500);
        await pull();
        // Como dice el juego: frenar la aguja en la zona verde.
        await k.sleep(500);
        await k.until(() => {
          const [mark, zone] = ["mark", "zone"].map((part) => document.querySelector(`#fishbar .${part}`)?.style);
          const past = parseFloat(mark?.left) - parseFloat(zone?.left);
          return past > parseFloat(zone?.width) * 0.25 && past < parseFloat(zone?.width) * 0.75;
        });
        await pull();
        await k.sleep(1600);
      },
    },
    arcadeShot("saltarin", 2.4, [0.19, 0.16, 0.62]),
    arcadeShot("ratones", 2.2, [0.19, 0.22, 0.62]),
    arcadeShot("torre", 2.2, [0.19, 0.3, 0.62]),
  ],
};
