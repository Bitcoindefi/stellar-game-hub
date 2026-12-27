/**
 * A Dark Room, con "lights off", que es como mejor se ve. Muestra el comienzo
 * y el camino hasta la primera pelea; lo que viene después se descubre jugando.
 */

/** Dentro de la página: una aldea a media partida, guardada como la guarda el juego. */
function settle() {
  const { State } = window;
  State.config.lightsOff = true;
  State.features.location = { room: true, outside: true };
  State.game = {
    ...State.game,
    builder: { level: 4 },
    fire: { value: 4 },
    temperature: { value: 4 },
    buildings: { trap: 9, cart: 1, hut: 13, lodge: 1, "trading post": 1, tannery: 1, smokehouse: 1, workshop: 1 },
    population: 49,
    workers: { hunter: 14, trapper: 9, tanner: 4, charcutier: 6 },
    outside: { seenForest: true },
  };
  State.stores = { wood: 2140, fur: 1312, meat: 640, bait: 188, leather: 96, "cured meat": 212, scales: 41, teeth: 57, cloth: 12, iron: 30, compass: 1, "bone spear": 1, "iron sword": 1, bolas: 6, waterskin: 1, "l armour": 1 };
  State.outfit = { "cured meat": 14, "iron sword": 1, bolas: 4, "bone spear": 1 };
  window.Engine.saveGame();
}

const visible = (id) => {
  const el = document.getElementById(id);
  return Boolean(el?.offsetParent) && !el.classList.contains("disabled");
};

export const plan = {
  viewport: { width: 1200, height: 675 },
  scale: 3,
  seed: 4,
  alt: {
    es: "Texto blanco sobre negro. Alguien prende un fuego en un cuarto helado, una aldea crece, un caminante dibuja el mapa de a un signo por paso y una bestia le salta encima.",
    en: "White text on black. Someone lights a fire in a freezing room, a village grows, a wanderer draws the map one character at a time and a beast leaps out.",
  },
  close: { paper: "#000000", ink: "#eeeeee", accent: "#eeeeee", font: '"Times New Roman", Times, serif', weight: 400 },
  async open(k) {
    await k.click(/^disable audio$/).catch(() => {});
    await k.eval(() => window.Engine.turnLightsOff());
    await k.sleep(1200);
  },
  shots: [
    {
      name: "fire",
      seconds: 3,
      speed: 1.3,
      crop: [0.1, 0, 0.38],
      async play(k) {
        await k.moveTo(0.36, 0.13, 500);
        await k.click("#lightButton");
        await k.sleep(2000);
        await k.click("#stokeButton", 500).catch(() => {});
      },
    },
    {
      name: "village",
      seconds: 2.8,
      crop: [0.28, 0, 0.62],
      async ready(k) {
        await k.eval(settle);
        await k.page.reload();
        await k.click(/^disable audio$/, 3000).catch(() => {});
        await k.sleep(800);
        await k.click(/village|forest/i);
        await k.sleep(900);
      },
      async play(k) {
        await k.click("#gatherButton");
        await k.sleep(700);
        await k.click("#trapsButton", 500).catch(() => {});
      },
    },
    {
      name: "path",
      seconds: 3.2,
      take: "end",
      crop: [0.36, 0.26, 0.44],
      async ready(k) {
        await k.click(/^A Dusty Path$/);
        await k.sleep(800);
        await k.eval(() => {
          for (const [x, y, r] of [[30, 30, 9], [22, 26, 6], [38, 36, 7], [30, 20, 5]]) window.World.uncoverMap(x, y, r, window.State.game.world.mask);
        });
        await k.eval(() => (window.World.FIGHT_CHANCE = 0));
        await k.click("#embarkButton");
        await k.sleep(700);
      },
      async play(k) {
        // Cada paso gasta agua, y lleva para veinte.
        for (let n = 0; n < 19; n++) {
          // Los primeros pasos, tranquilos; después, que pase lo que tenga que pasar.
          if (n === 13) await k.eval(() => (window.World.FIGHT_CHANCE = 1));
          await k.key(["ArrowRight", "ArrowDown", "ArrowRight", "ArrowRight", "ArrowUp"][n % 5]);
          await k.sleep(190);
          if (await k.eval(() => Boolean(document.getElementById("event")))) break;
        }
      },
    },
    {
      name: "fight",
      seconds: 2.8,
      crop: [0.3, 0.05, 0.4],
      async play(k) {
        for (let t = 0; t < 4000; t += 200) {
          for (const id of ["attack_iron-sword", "attack_bone-spear", "attack_bolas"]) if (await k.eval(visible, id)) await k.click(`#${id}`);
          await k.sleep(200);
        }
      },
    },
  ],
};
