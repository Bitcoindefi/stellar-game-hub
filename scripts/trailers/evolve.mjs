/**
 * Evolve es un juego de esperar: una partida lleva semanas. El reloj interno
 * va por un worker, así que acá se lo reemplaza por uno que cuenta con el reloj
 * de la grabación y puede ir más rápido. La partida avanzada
 * (evolve.save.txt) la jugó un robot, y es un guardado común del juego.
 */
import { readFileSync } from "node:fs";

const SAVE = readFileSync(new URL("./evolve.save.txt", import.meta.url), "utf8").trim();

/** Dentro de la página: el worker del juego, con `window.__turbo` vueltas por latido. */
function fasterWorker() {
  window.__turbo = 1;
  window.Worker = class extends EventTarget {
    postMessage({ loop, period }) {
      clearInterval(this.beat);
      if (loop === "start") this.beat = setInterval(() => this.dispatchEvent(new MessageEvent("message", { data: { loop: "main", periods: window.__turbo } })), period);
    }
    terminate() {
      clearInterval(this.beat);
    }
  };
}

/** Abre el guardado y espera a ver la ciudad. */
async function load(k) {
  await k.until(() => Boolean(window.LZString && window.importGame));
  await k
    .eval((save) => window.importGame(save), SAVE)
    .catch(() => {}); // Importar recarga la página.
  await k.sleep(2500);
  await k.until(() => [...document.querySelectorAll("#mainColumn a, #mainColumn span")].some((el) => el.textContent.trim() === "Research" && el.offsetParent));
}

/** La célula: junta ARN, lo pasa a ADN y se compra cada paso de la evolución apenas alcanza. */
async function evolve(k, ms, beat, clicks) {
  for (let t = 0; t < ms; t += beat) {
    await k.eval((clicks) => {
      const tap = (el) => el?.querySelector("a.button, a")?.click();
      const count = (el) => Number(el.querySelector(".count")?.textContent ?? 0);
      for (let i = 0; i < clicks; i++) tap(document.getElementById("evolution-rna"));
      for (let i = 0; i < clicks / 3; i++) tap(document.getElementById("evolution-dna"));
      const steps = [...document.querySelectorAll('.action[id^="evolution-"]')].filter((el) => el.offsetParent && !/-(rna|dna|sentience|bunker)$/.test(el.id));
      // De lo que se compra muchas veces, primero lo que menos hay: así aparece todo.
      tap(steps.filter((el) => !/\bcnam?\b/.test(el.className)).sort((a, b) => count(a) - count(b))[0]);
    }, clicks);
    await k.sleep(beat);
  }
}

/** Una sección del menú de arriba. */
const section = (k, name) => k.eval((name) => [...document.querySelectorAll("#mainColumn nav a")].find((el) => el.offsetParent && el.textContent.trim() === name)?.click(), name);

export const plan = {
  scale: 2,
  alt: {
    es: "Una pantalla oscura llena de números. Se recorre una ciudad entera, con cabañas, minas y bibliotecas de a decenas, sus oficios y su mercado. Después, el principio de todo: una célula junta ARN y ADN hasta tener membrana, orgánulos y núcleo.",
    en: "A dark screen full of numbers. A whole city scrolls by, with cabins, mines and libraries by the dozen, its trades and its market. Then, where it all began: a cell gathers RNA and DNA until it has a membrane, organelles and a nucleus.",
  },
  close: { paper: "#282828", ink: "#fabd2f", accent: "#fabd2f" },
  before: (k) => k.page.addInitScript(fasterWorker),
  // Una ventana chica: el juego se acomoda solo y las letras salen más grandes.
  viewport: { width: 900, height: 506 },
  shots: [
    {
      // La ciudad entera, de punta a punta.
      name: "city",
      seconds: 4,
      async ready(k) {
        await load(k);
        // En el margen, para que ningún cartel de ayuda tape los edificios.
        await k.page.mouse.move(830, 300);
      },
      async play(k) {
        await k.sleep(600);
        for (let t = 0; t < 3000; t += 33) {
          await k.page.mouse.wheel(0, 7);
          await k.sleep(33);
        }
      },
    },
    {
      name: "sections",
      seconds: 3.2,
      async play(k) {
        for (const name of ["Civics", "Research", "Resources", "Stats"]) {
          await section(k, name);
          await k.sleep(800);
        }
      },
    },
    {
      // El principio de todo: una partida nueva, con el reloj del juego diez veces más rápido.
      name: "soup",
      seconds: 6,
      speed: 2,
      fresh: {},
      async ready(k) {
        await k.sleep(1500);
        await k.eval(() => (window.__turbo = 10));
        await evolve(k, 2000, 66, 9);
      },
      play: (k) => evolve(k, 12_000, 66, 9),
    },
  ],
};
